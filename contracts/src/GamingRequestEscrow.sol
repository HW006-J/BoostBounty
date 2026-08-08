// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {ReentrancyGuard} from "./utils/ReentrancyGuard.sol";
import {PullPayment} from "./utils/PullPayment.sol";

/// @title GamingRequestEscrow
/// @notice Escrow for paid gaming tasks. A requester posts a task and locks the
/// MON reward. A worker accepts by locking a security deposit, completes the
/// task, and submits evidence. The requester approves (paying reward + deposit
/// back to the worker) or disputes (sent to a simple hackathon arbiter).
/// @dev No account credentials are ever stored onchain — see `accountAccessRequired`.
contract GamingRequestEscrow is ReentrancyGuard, PullPayment {
    enum Status {
        Open,
        Accepted,
        Submitted,
        Approved,
        Disputed,
        Resolved,
        Cancelled,
        Reclaimed
    }

    struct Request {
        address requester;
        address worker;
        uint256 reward;
        uint256 workerDeposit;
        uint64 acceptanceDeadline;
        uint64 completionWindow;
        uint64 completionDeadline;
        bool accountAccessRequired;
        Status status;
        string game;
        string platform;
        string taskTitle;
        string description;
        string evidenceURI;
    }

    address public immutable arbiter;

    uint256 public requestCount;
    mapping(uint256 => Request) private _requests;

    event RequestCreated(
        uint256 indexed id,
        address indexed requester,
        string game,
        string platform,
        string taskTitle,
        uint256 reward,
        uint256 workerDeposit,
        uint64 acceptanceDeadline,
        uint64 completionWindow,
        bool accountAccessRequired
    );
    event RequestAccepted(uint256 indexed id, address indexed worker, uint64 completionDeadline);
    event EvidenceSubmitted(uint256 indexed id, address indexed worker, string evidenceURI);
    event RequestApproved(uint256 indexed id, address indexed worker, uint256 payout);
    event RequestDisputed(uint256 indexed id, address indexed requester);
    event DisputeResolved(uint256 indexed id, bool workerWon, uint256 payout, address payee);
    event RequestCancelled(uint256 indexed id);
    event RequestReclaimed(uint256 indexed id, uint256 payout);

    error NotRequester();
    error NotWorker();
    error NotArbiter();
    error NotArbiterOrRequester();
    error WrongStatus();
    error DeadlinePassed();
    error DeadlineNotPassed();
    error IncorrectValue();
    error InvalidInput();
    error CannotAcceptOwnRequest();

    modifier onlyArbiter() {
        if (msg.sender != arbiter) revert NotArbiter();
        _;
    }

    constructor(address _arbiter) {
        arbiter = _arbiter == address(0) ? msg.sender : _arbiter;
    }

    /// @notice Post a gaming task and escrow the reward.
    function createRequest(
        string calldata game,
        string calldata platform,
        string calldata taskTitle,
        string calldata description,
        uint256 workerDeposit,
        uint64 acceptanceDeadline,
        uint64 completionWindow,
        bool accountAccessRequired
    ) external payable returns (uint256 id) {
        if (msg.value == 0) revert InvalidInput();
        if (bytes(game).length == 0 || bytes(taskTitle).length == 0) revert InvalidInput();
        if (acceptanceDeadline <= block.timestamp) revert InvalidInput();
        if (completionWindow == 0) revert InvalidInput();

        id = requestCount++;

        Request storage r = _requests[id];
        r.requester = msg.sender;
        r.reward = msg.value;
        r.workerDeposit = workerDeposit;
        r.acceptanceDeadline = acceptanceDeadline;
        r.completionWindow = completionWindow;
        r.accountAccessRequired = accountAccessRequired;
        r.status = Status.Open;
        r.game = game;
        r.platform = platform;
        r.taskTitle = taskTitle;
        r.description = description;

        emit RequestCreated(
            id,
            msg.sender,
            game,
            platform,
            taskTitle,
            msg.value,
            workerDeposit,
            acceptanceDeadline,
            completionWindow,
            accountAccessRequired
        );
    }

    /// @notice Accept an open request by locking the required security deposit.
    function acceptRequest(uint256 id) external payable {
        Request storage r = _requests[id];
        if (r.status != Status.Open) revert WrongStatus();
        if (block.timestamp > r.acceptanceDeadline) revert DeadlinePassed();
        if (msg.sender == r.requester) revert CannotAcceptOwnRequest();
        if (msg.value != r.workerDeposit) revert IncorrectValue();

        r.worker = msg.sender;
        r.status = Status.Accepted;
        r.completionDeadline = uint64(block.timestamp) + r.completionWindow;

        emit RequestAccepted(id, msg.sender, r.completionDeadline);
    }

    /// @notice Worker submits proof of completion (a URI/hash — never credentials).
    function submitEvidence(uint256 id, string calldata evidenceURI) external {
        Request storage r = _requests[id];
        if (msg.sender != r.worker) revert NotWorker();
        if (r.status != Status.Accepted) revert WrongStatus();
        if (bytes(evidenceURI).length == 0) revert InvalidInput();

        r.evidenceURI = evidenceURI;
        r.status = Status.Submitted;

        emit EvidenceSubmitted(id, msg.sender, evidenceURI);
    }

    /// @notice Requester approves the submitted work, paying the worker.
    function approve(uint256 id) external nonReentrant {
        Request storage r = _requests[id];
        if (msg.sender != r.requester) revert NotRequester();
        if (r.status != Status.Submitted) revert WrongStatus();

        r.status = Status.Approved;
        uint256 payout = r.reward + r.workerDeposit;

        emit RequestApproved(id, r.worker, payout);
        _sendOrQueue(r.worker, payout);
    }

    /// @notice Requester disputes the submitted work, sending it to the arbiter.
    function dispute(uint256 id) external {
        Request storage r = _requests[id];
        if (msg.sender != r.requester) revert NotRequester();
        if (r.status != Status.Submitted) revert WrongStatus();

        r.status = Status.Disputed;
        emit RequestDisputed(id, msg.sender);
    }

    /// @notice Hackathon arbiter resolves a dispute in favor of one party.
    function resolveDispute(uint256 id, bool workerWins) external nonReentrant onlyArbiter {
        Request storage r = _requests[id];
        if (r.status != Status.Disputed) revert WrongStatus();

        r.status = Status.Resolved;
        uint256 payout = r.reward + r.workerDeposit;
        address payee = workerWins ? r.worker : r.requester;

        emit DisputeResolved(id, workerWins, payout, payee);
        _sendOrQueue(payee, payout);
    }

    /// @notice Requester cancels a request that nobody has accepted yet.
    function cancelRequest(uint256 id) external nonReentrant {
        Request storage r = _requests[id];
        if (msg.sender != r.requester) revert NotRequester();
        if (r.status != Status.Open) revert WrongStatus();

        r.status = Status.Cancelled;
        uint256 refund = r.reward;

        emit RequestCancelled(id);
        _sendOrQueue(r.requester, refund);
    }

    /// @notice Requester reclaims the reward if nobody accepted before the deadline.
    function reclaimExpiredAcceptance(uint256 id) external nonReentrant {
        Request storage r = _requests[id];
        if (msg.sender != r.requester) revert NotRequester();
        if (r.status != Status.Open) revert WrongStatus();
        if (block.timestamp <= r.acceptanceDeadline) revert DeadlineNotPassed();

        r.status = Status.Reclaimed;
        uint256 refund = r.reward;

        emit RequestReclaimed(id, refund);
        _sendOrQueue(r.requester, refund);
    }

    /// @notice Requester reclaims reward + forfeited worker deposit if the worker
    /// never submitted evidence within the completion window.
    function reclaimAfterWorkerTimeout(uint256 id) external nonReentrant {
        Request storage r = _requests[id];
        if (msg.sender != r.requester) revert NotRequester();
        if (r.status != Status.Accepted) revert WrongStatus();
        if (block.timestamp <= r.completionDeadline) revert DeadlineNotPassed();

        r.status = Status.Reclaimed;
        uint256 payout = r.reward + r.workerDeposit;

        emit RequestReclaimed(id, payout);
        _sendOrQueue(r.requester, payout);
    }

    function getRequest(uint256 id) external view returns (Request memory) {
        return _requests[id];
    }
}
