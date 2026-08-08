// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Test} from "forge-std/Test.sol";
import {GamingRequestEscrow} from "../src/GamingRequestEscrow.sol";
import {PullPayment} from "../src/utils/PullPayment.sol";
import {RevertingReceiver} from "./helpers/RevertingReceiver.sol";
import {ToggleReceiver} from "./helpers/ToggleReceiver.sol";

contract GamingRequestEscrowTest is Test {
    GamingRequestEscrow escrow;

    address arbiter = makeAddr("arbiter");
    address requester = makeAddr("requester");
    address worker = makeAddr("worker");
    address stranger = makeAddr("stranger");

    uint256 constant REWARD = 10 ether;
    uint256 constant DEPOSIT = 2 ether;
    uint64 acceptanceDeadline;
    uint64 constant COMPLETION_WINDOW = 1 days;

    function setUp() public {
        escrow = new GamingRequestEscrow(arbiter);
        acceptanceDeadline = uint64(block.timestamp + 7 days);

        vm.deal(requester, 100 ether);
        vm.deal(worker, 100 ether);
        vm.deal(stranger, 100 ether);
    }

    function _createRequest() internal returns (uint256 id) {
        vm.prank(requester);
        id = escrow.createRequest{value: REWARD}(
            "GTA 6", "PS5", "Gain 10 levels", "Grind story missions", DEPOSIT,
            acceptanceDeadline, COMPLETION_WINDOW, false
        );
    }

    function _createAndAccept() internal returns (uint256 id) {
        id = _createRequest();
        vm.prank(worker);
        escrow.acceptRequest{value: DEPOSIT}(id);
    }

    function _createAcceptSubmit() internal returns (uint256 id) {
        id = _createAndAccept();
        vm.prank(worker);
        escrow.submitEvidence(id, "ipfs://evidence");
    }

    // ---------- createRequest ----------

    function test_CreateRequest_StoresStateAndEscrowsReward() public {
        uint256 id = _createRequest();

        GamingRequestEscrow.Request memory r = escrow.getRequest(id);
        assertEq(r.requester, requester);
        assertEq(r.worker, address(0));
        assertEq(r.reward, REWARD);
        assertEq(r.workerDeposit, DEPOSIT);
        assertEq(uint8(r.status), uint8(GamingRequestEscrow.Status.Open));
        assertEq(address(escrow).balance, REWARD);
        assertEq(escrow.requestCount(), 1);
    }

    function test_CreateRequest_EmitsEvent() public {
        vm.expectEmit(true, true, false, true);
        emit GamingRequestEscrow.RequestCreated(
            0, requester, "GTA 6", "PS5", "Gain 10 levels", REWARD, DEPOSIT, acceptanceDeadline,
            COMPLETION_WINDOW, false
        );
        _createRequest();
    }

    function test_CreateRequest_RevertsOnZeroReward() public {
        vm.prank(requester);
        vm.expectRevert(GamingRequestEscrow.InvalidInput.selector);
        escrow.createRequest(
            "GTA 6", "PS5", "Gain 10 levels", "desc", DEPOSIT, acceptanceDeadline,
            COMPLETION_WINDOW, false
        );
    }

    function test_CreateRequest_RevertsOnEmptyGame() public {
        vm.prank(requester);
        vm.expectRevert(GamingRequestEscrow.InvalidInput.selector);
        escrow.createRequest{value: REWARD}(
            "", "PS5", "Gain 10 levels", "desc", DEPOSIT, acceptanceDeadline, COMPLETION_WINDOW,
            false
        );
    }

    function test_CreateRequest_RevertsOnPastAcceptanceDeadline() public {
        vm.prank(requester);
        vm.expectRevert(GamingRequestEscrow.InvalidInput.selector);
        escrow.createRequest{value: REWARD}(
            "GTA 6", "PS5", "Gain 10 levels", "desc", DEPOSIT, uint64(block.timestamp),
            COMPLETION_WINDOW, false
        );
    }

    // ---------- acceptRequest ----------

    function test_AcceptRequest_SetsWorkerAndDeadline() public {
        uint256 id = _createRequest();
        vm.prank(worker);
        escrow.acceptRequest{value: DEPOSIT}(id);

        GamingRequestEscrow.Request memory r = escrow.getRequest(id);
        assertEq(r.worker, worker);
        assertEq(uint8(r.status), uint8(GamingRequestEscrow.Status.Accepted));
        assertEq(r.completionDeadline, block.timestamp + COMPLETION_WINDOW);
        assertEq(address(escrow).balance, REWARD + DEPOSIT);
    }

    function test_AcceptRequest_RevertsWrongDepositAmount() public {
        uint256 id = _createRequest();
        vm.prank(worker);
        vm.expectRevert(GamingRequestEscrow.IncorrectValue.selector);
        escrow.acceptRequest{value: DEPOSIT - 1}(id);
    }

    function test_AcceptRequest_RevertsAfterDeadline() public {
        uint256 id = _createRequest();
        vm.warp(acceptanceDeadline + 1);
        vm.prank(worker);
        vm.expectRevert(GamingRequestEscrow.DeadlinePassed.selector);
        escrow.acceptRequest{value: DEPOSIT}(id);
    }

    function test_AcceptRequest_RevertsSelfAccept() public {
        uint256 id = _createRequest();
        vm.prank(requester);
        vm.expectRevert(GamingRequestEscrow.CannotAcceptOwnRequest.selector);
        escrow.acceptRequest{value: DEPOSIT}(id);
    }

    function test_AcceptRequest_RevertsWhenAlreadyAccepted() public {
        uint256 id = _createAndAccept();
        vm.prank(stranger);
        vm.expectRevert(GamingRequestEscrow.WrongStatus.selector);
        escrow.acceptRequest{value: DEPOSIT}(id);
    }

    // ---------- submitEvidence ----------

    function test_SubmitEvidence_UpdatesStateAndStatus() public {
        uint256 id = _createAndAccept();
        vm.prank(worker);
        escrow.submitEvidence(id, "ipfs://proof");

        GamingRequestEscrow.Request memory r = escrow.getRequest(id);
        assertEq(r.evidenceURI, "ipfs://proof");
        assertEq(uint8(r.status), uint8(GamingRequestEscrow.Status.Submitted));
    }

    function test_SubmitEvidence_RevertsNotWorker() public {
        uint256 id = _createAndAccept();
        vm.prank(stranger);
        vm.expectRevert(GamingRequestEscrow.NotWorker.selector);
        escrow.submitEvidence(id, "ipfs://proof");
    }

    // ---------- approve ----------

    function test_Approve_PaysWorkerRewardPlusDeposit() public {
        uint256 id = _createAcceptSubmit();
        uint256 balBefore = worker.balance;

        vm.prank(requester);
        escrow.approve(id);

        assertEq(worker.balance, balBefore + REWARD + DEPOSIT);
        assertEq(address(escrow).balance, 0);
        GamingRequestEscrow.Request memory r = escrow.getRequest(id);
        assertEq(uint8(r.status), uint8(GamingRequestEscrow.Status.Approved));
    }

    function test_Approve_RevertsNotRequester() public {
        uint256 id = _createAcceptSubmit();
        vm.prank(stranger);
        vm.expectRevert(GamingRequestEscrow.NotRequester.selector);
        escrow.approve(id);
    }

    function test_Approve_RevertsWrongStatus() public {
        uint256 id = _createAndAccept();
        vm.prank(requester);
        vm.expectRevert(GamingRequestEscrow.WrongStatus.selector);
        escrow.approve(id);
    }

    // ---------- dispute / resolveDispute ----------

    function test_Dispute_SetsStatusDisputed() public {
        uint256 id = _createAcceptSubmit();
        vm.prank(requester);
        escrow.dispute(id);

        GamingRequestEscrow.Request memory r = escrow.getRequest(id);
        assertEq(uint8(r.status), uint8(GamingRequestEscrow.Status.Disputed));
    }

    function test_ResolveDispute_WorkerWinsPaysWorker() public {
        uint256 id = _createAcceptSubmit();
        vm.prank(requester);
        escrow.dispute(id);

        uint256 balBefore = worker.balance;
        vm.prank(arbiter);
        escrow.resolveDispute(id, true);

        assertEq(worker.balance, balBefore + REWARD + DEPOSIT);
    }

    function test_ResolveDispute_RequesterWinsPaysRequester() public {
        uint256 id = _createAcceptSubmit();
        vm.prank(requester);
        escrow.dispute(id);

        uint256 balBefore = requester.balance;
        vm.prank(arbiter);
        escrow.resolveDispute(id, false);

        assertEq(requester.balance, balBefore + REWARD + DEPOSIT);
    }

    function test_ResolveDispute_RevertsNotArbiter() public {
        uint256 id = _createAcceptSubmit();
        vm.prank(requester);
        escrow.dispute(id);

        vm.prank(stranger);
        vm.expectRevert(GamingRequestEscrow.NotArbiter.selector);
        escrow.resolveDispute(id, true);
    }

    // ---------- cancelRequest ----------

    function test_CancelRequest_RefundsRequester() public {
        uint256 id = _createRequest();
        uint256 balBefore = requester.balance;

        vm.prank(requester);
        escrow.cancelRequest(id);

        assertEq(requester.balance, balBefore + REWARD);
        assertEq(address(escrow).balance, 0);
    }

    function test_CancelRequest_RevertsAfterAccepted() public {
        uint256 id = _createAndAccept();
        vm.prank(requester);
        vm.expectRevert(GamingRequestEscrow.WrongStatus.selector);
        escrow.cancelRequest(id);
    }

    // ---------- reclaimExpiredAcceptance ----------

    function test_ReclaimExpiredAcceptance_RefundsRequester() public {
        uint256 id = _createRequest();
        vm.warp(acceptanceDeadline + 1);

        uint256 balBefore = requester.balance;
        vm.prank(requester);
        escrow.reclaimExpiredAcceptance(id);

        assertEq(requester.balance, balBefore + REWARD);
    }

    function test_ReclaimExpiredAcceptance_RevertsBeforeDeadline() public {
        uint256 id = _createRequest();
        vm.prank(requester);
        vm.expectRevert(GamingRequestEscrow.DeadlineNotPassed.selector);
        escrow.reclaimExpiredAcceptance(id);
    }

    // ---------- reclaimAfterWorkerTimeout ----------

    function test_ReclaimAfterWorkerTimeout_PaysRewardPlusDepositToRequester() public {
        uint256 id = _createAndAccept();
        vm.warp(block.timestamp + COMPLETION_WINDOW + 1);

        uint256 balBefore = requester.balance;
        vm.prank(requester);
        escrow.reclaimAfterWorkerTimeout(id);

        assertEq(requester.balance, balBefore + REWARD + DEPOSIT);
    }

    function test_ReclaimAfterWorkerTimeout_RevertsBeforeDeadline() public {
        uint256 id = _createAndAccept();
        vm.prank(requester);
        vm.expectRevert(GamingRequestEscrow.DeadlineNotPassed.selector);
        escrow.reclaimAfterWorkerTimeout(id);
    }

    // ---------- pull payment fallback ----------

    function test_Approve_QueuesPaymentWhenWorkerRejectsTransfer() public {
        RevertingReceiver badWorker = new RevertingReceiver();
        vm.deal(address(badWorker), 10 ether);

        uint256 id = _createRequest();
        vm.prank(address(badWorker));
        escrow.acceptRequest{value: DEPOSIT}(id);
        vm.prank(address(badWorker));
        escrow.submitEvidence(id, "ipfs://proof");

        vm.prank(requester);
        escrow.approve(id);

        assertEq(escrow.pendingWithdrawals(address(badWorker)), REWARD + DEPOSIT);
        assertEq(address(escrow).balance, REWARD + DEPOSIT);
    }

    function test_Withdraw_SucceedsOnceRecipientCanAccept() public {
        ToggleReceiver badWorker = new ToggleReceiver();
        vm.deal(address(badWorker), 10 ether);
        badWorker.setAccepting(false);

        uint256 id = _createRequest();
        vm.prank(address(badWorker));
        badWorker.callFn{value: DEPOSIT}(
            address(escrow), abi.encodeWithSelector(escrow.acceptRequest.selector, id)
        );

        vm.prank(address(badWorker));
        escrow.submitEvidence(id, "ipfs://proof");

        vm.prank(requester);
        escrow.approve(id);

        assertEq(escrow.pendingWithdrawals(address(badWorker)), REWARD + DEPOSIT);

        badWorker.setAccepting(true);
        vm.prank(address(badWorker));
        badWorker.callFn(address(escrow), abi.encodeWithSelector(escrow.withdraw.selector));

        assertEq(escrow.pendingWithdrawals(address(badWorker)), 0);
        assertEq(address(badWorker).balance, 10 ether + REWARD);
    }

    function test_Withdraw_RevertsWhenNoFundsDue() public {
        vm.prank(stranger);
        vm.expectRevert(PullPayment.NoFundsDue.selector);
        escrow.withdraw();
    }

    // ---------- fuzz ----------

    function testFuzz_CreateAndAcceptRoundTrips(uint96 reward, uint96 deposit) public {
        vm.assume(reward > 0 && reward < 1000 ether);
        vm.assume(deposit < 1000 ether);

        vm.deal(requester, uint256(reward) + 1 ether);
        vm.prank(requester);
        uint256 id = escrow.createRequest{value: reward}(
            "Game", "PC", "Task", "desc", deposit, acceptanceDeadline, COMPLETION_WINDOW, false
        );

        vm.deal(worker, uint256(deposit) + 1 ether);
        vm.prank(worker);
        escrow.acceptRequest{value: deposit}(id);

        GamingRequestEscrow.Request memory r = escrow.getRequest(id);
        assertEq(r.reward, reward);
        assertEq(r.workerDeposit, deposit);
        assertEq(address(escrow).balance, uint256(reward) + deposit);
    }
}
