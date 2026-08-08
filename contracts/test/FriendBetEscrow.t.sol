// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Test} from "forge-std/Test.sol";
import {FriendBetEscrow} from "../src/FriendBetEscrow.sol";

contract FriendBetEscrowTest is Test {
    FriendBetEscrow escrow;

    address arbiter = makeAddr("arbiter");
    address creator = makeAddr("creator");
    address opponent = makeAddr("opponent");
    address stranger = makeAddr("stranger");

    uint256 constant STAKE = 5 ether;
    uint64 acceptanceDeadline;
    uint64 constant RESULT_WINDOW = 1 days;

    function setUp() public {
        escrow = new FriendBetEscrow(arbiter);
        acceptanceDeadline = uint64(block.timestamp + 7 days);

        vm.deal(creator, 100 ether);
        vm.deal(opponent, 100 ether);
        vm.deal(stranger, 100 ether);
    }

    function _createBet() internal returns (uint256 id) {
        vm.prank(creator);
        id = escrow.createBet{value: STAKE}(
            "You won't run 2km today", acceptanceDeadline, RESULT_WINDOW
        );
    }

    function _createAndAccept() internal returns (uint256 id) {
        id = _createBet();
        vm.prank(opponent);
        escrow.acceptBet{value: STAKE}(id);
    }

    // ---------- createBet ----------

    function test_CreateBet_StoresStateAndEscrowsStake() public {
        uint256 id = _createBet();

        FriendBetEscrow.Bet memory b = escrow.getBet(id);
        assertEq(b.creator, creator);
        assertEq(b.stake, STAKE);
        assertEq(uint8(b.status), uint8(FriendBetEscrow.Status.Open));
        assertEq(address(escrow).balance, STAKE);
    }

    function test_CreateBet_RevertsOnZeroStake() public {
        vm.prank(creator);
        vm.expectRevert(FriendBetEscrow.InvalidInput.selector);
        escrow.createBet("challenge", acceptanceDeadline, RESULT_WINDOW);
    }

    // ---------- acceptBet ----------

    function test_AcceptBet_SetsOpponentAndPot() public {
        uint256 id = _createAndAccept();

        FriendBetEscrow.Bet memory b = escrow.getBet(id);
        assertEq(b.opponent, opponent);
        assertEq(uint8(b.status), uint8(FriendBetEscrow.Status.Accepted));
        assertEq(address(escrow).balance, STAKE * 2);
    }

    function test_AcceptBet_RevertsMismatchedStake() public {
        uint256 id = _createBet();
        vm.prank(opponent);
        vm.expectRevert(FriendBetEscrow.IncorrectValue.selector);
        escrow.acceptBet{value: STAKE - 1}(id);
    }

    function test_AcceptBet_RevertsSelfAccept() public {
        uint256 id = _createBet();
        vm.prank(creator);
        vm.expectRevert(FriendBetEscrow.CannotAcceptOwnBet.selector);
        escrow.acceptBet{value: STAKE}(id);
    }

    // ---------- submitResult / confirmResult ----------

    function test_SubmitResult_ByCreatorClaimingSelfAsWinner() public {
        uint256 id = _createAndAccept();
        vm.prank(creator);
        escrow.submitResult(id, creator, "ipfs://proof");

        FriendBetEscrow.Bet memory b = escrow.getBet(id);
        assertEq(b.resultSubmitter, creator);
        assertEq(b.claimedWinner, creator);
        assertEq(uint8(b.status), uint8(FriendBetEscrow.Status.ResultSubmitted));
    }

    function test_SubmitResult_RevertsInvalidWinner() public {
        uint256 id = _createAndAccept();
        vm.prank(creator);
        vm.expectRevert(FriendBetEscrow.InvalidWinner.selector);
        escrow.submitResult(id, stranger, "ipfs://proof");
    }

    function test_ConfirmResult_CannotBeCalledBySubmitter() public {
        uint256 id = _createAndAccept();
        vm.prank(creator);
        escrow.submitResult(id, creator, "ipfs://proof");

        vm.prank(creator);
        vm.expectRevert(FriendBetEscrow.CannotConfirmOwnSubmission.selector);
        escrow.confirmResult(id);
    }

    function test_ConfirmResult_PaysWinnerFullPot() public {
        uint256 id = _createAndAccept();
        vm.prank(creator);
        escrow.submitResult(id, creator, "ipfs://proof");

        uint256 balBefore = creator.balance;
        vm.prank(opponent);
        escrow.confirmResult(id);

        assertEq(creator.balance, balBefore + STAKE * 2);
        assertEq(address(escrow).balance, 0);
    }

    function test_ConfirmResult_RevertsNotParticipant() public {
        uint256 id = _createAndAccept();
        vm.prank(creator);
        escrow.submitResult(id, creator, "ipfs://proof");

        vm.prank(stranger);
        vm.expectRevert(FriendBetEscrow.NotParticipant.selector);
        escrow.confirmResult(id);
    }

    // ---------- disputeResult / resolveDispute ----------

    function test_DisputeResult_CannotBeCalledBySubmitter() public {
        uint256 id = _createAndAccept();
        vm.prank(opponent);
        escrow.submitResult(id, opponent, "ipfs://proof");

        vm.prank(opponent);
        vm.expectRevert(FriendBetEscrow.CannotConfirmOwnSubmission.selector);
        escrow.disputeResult(id);
    }

    function test_ResolveDispute_PaysArbiterChosenWinner() public {
        uint256 id = _createAndAccept();
        vm.prank(opponent);
        escrow.submitResult(id, opponent, "ipfs://proof");
        vm.prank(creator);
        escrow.disputeResult(id);

        uint256 balBefore = creator.balance;
        vm.prank(arbiter);
        escrow.resolveDispute(id, creator);

        assertEq(creator.balance, balBefore + STAKE * 2);
    }

    function test_ResolveDispute_RevertsNotArbiter() public {
        uint256 id = _createAndAccept();
        vm.prank(opponent);
        escrow.submitResult(id, opponent, "ipfs://proof");
        vm.prank(creator);
        escrow.disputeResult(id);

        vm.prank(stranger);
        vm.expectRevert(FriendBetEscrow.NotArbiter.selector);
        escrow.resolveDispute(id, creator);
    }

    function test_ResolveDispute_PersistsArbiterDecisionEvenIfItOverturnsTheClaim() public {
        uint256 id = _createAndAccept();
        // opponent falsely claims themselves the winner
        vm.prank(opponent);
        escrow.submitResult(id, opponent, "ipfs://proof");
        vm.prank(creator);
        escrow.disputeResult(id);

        // arbiter overturns the claim in favor of creator
        vm.prank(arbiter);
        escrow.resolveDispute(id, creator);

        FriendBetEscrow.Bet memory b = escrow.getBet(id);
        assertEq(b.claimedWinner, creator);
    }

    // ---------- cancelBet ----------

    function test_CancelBet_RefundsCreator() public {
        uint256 id = _createBet();
        uint256 balBefore = creator.balance;

        vm.prank(creator);
        escrow.cancelBet(id);

        assertEq(creator.balance, balBefore + STAKE);
    }

    function test_CancelBet_RevertsAfterAccepted() public {
        uint256 id = _createAndAccept();
        vm.prank(creator);
        vm.expectRevert(FriendBetEscrow.WrongStatus.selector);
        escrow.cancelBet(id);
    }

    // ---------- reclaimExpiredAcceptance ----------

    function test_ReclaimExpiredAcceptance_RefundsCreator() public {
        uint256 id = _createBet();
        vm.warp(acceptanceDeadline + 1);

        uint256 balBefore = creator.balance;
        vm.prank(creator);
        escrow.reclaimExpiredAcceptance(id);

        assertEq(creator.balance, balBefore + STAKE);
    }

    // ---------- reclaimAfterResultTimeout ----------

    function test_ReclaimAfterResultTimeout_RefundsBothParticipants() public {
        uint256 id = _createAndAccept();
        vm.warp(block.timestamp + RESULT_WINDOW + 1);

        uint256 creatorBalBefore = creator.balance;
        uint256 opponentBalBefore = opponent.balance;

        vm.prank(stranger);
        vm.expectRevert(FriendBetEscrow.NotParticipant.selector);
        escrow.reclaimAfterResultTimeout(id);

        vm.prank(creator);
        escrow.reclaimAfterResultTimeout(id);

        assertEq(creator.balance, creatorBalBefore + STAKE);
        assertEq(opponent.balance, opponentBalBefore + STAKE);
        assertEq(address(escrow).balance, 0);
    }

    function test_ReclaimAfterResultTimeout_RevertsBeforeDeadline() public {
        uint256 id = _createAndAccept();
        vm.prank(creator);
        vm.expectRevert(FriendBetEscrow.DeadlineNotPassed.selector);
        escrow.reclaimAfterResultTimeout(id);
    }
}
