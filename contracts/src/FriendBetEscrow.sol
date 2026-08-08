// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {ReentrancyGuard} from "./utils/ReentrancyGuard.sol";
import {PullPayment} from "./utils/PullPayment.sol";

/// @title FriendBetEscrow
/// @notice Escrow for 1v1 friend challenges. Both sides stake equal MON into a
/// pot. Either participant can submit the result, but only the *other*
/// participant can confirm it — a participant can never confirm their own
/// submitted result. Disputes go to a simple hackathon arbiter.
contract FriendBetEscrow is ReentrancyGuard, PullPayment {
    enum Status {
        Open,
        Accepted,
        ResultSubmitted,
        Confirmed,
        Disputed,
        Resolved,
        Cancelled,
        Reclaimed
    }

    struct Bet {
        address creator;
        address opponent;
        uint256 stake;
        uint64 acceptanceDeadline;
        uint64 resultWindow;
        uint64 resultDeadline;
        Status status;
        address resultSubmitter;
        address claimedWinner;
        string challenge;
        string evidenceURI;
    }

    address public immutable arbiter;

    uint256 public betCount;
    mapping(uint256 => Bet) private _bets;

    event BetCreated(
        uint256 indexed id,
        address indexed creator,
        string challenge,
        uint256 stake,
        uint64 acceptanceDeadline,
        uint64 resultWindow
    );
    event BetAccepted(uint256 indexed id, address indexed opponent, uint64 resultDeadline);
    event ResultSubmitted(
        uint256 indexed id, address indexed submitter, address claimedWinner, string evidenceURI
    );
    event ResultConfirmed(uint256 indexed id, address indexed winner, uint256 payout);
    event ResultDisputed(uint256 indexed id, address indexed disputer);
    event DisputeResolved(uint256 indexed id, address indexed winner, uint256 payout);
    event BetCancelled(uint256 indexed id);
    event BetReclaimed(uint256 indexed id, uint256 refundEach);

    error NotCreator();
    error NotParticipant();
    error NotArbiter();
    error CannotConfirmOwnSubmission();
    error WrongStatus();
    error DeadlinePassed();
    error DeadlineNotPassed();
    error IncorrectValue();
    error InvalidInput();
    error InvalidWinner();
    error CannotAcceptOwnBet();

    modifier onlyArbiter() {
        if (msg.sender != arbiter) revert NotArbiter();
        _;
    }

    constructor(address _arbiter) {
        arbiter = _arbiter == address(0) ? msg.sender : _arbiter;
    }

    /// @notice Create a friend bet challenge and stake MON into the pot.
    function createBet(string calldata challenge, uint64 acceptanceDeadline, uint64 resultWindow)
        external
        payable
        returns (uint256 id)
    {
        if (msg.value == 0) revert InvalidInput();
        if (bytes(challenge).length == 0) revert InvalidInput();
        if (acceptanceDeadline <= block.timestamp) revert InvalidInput();
        if (resultWindow == 0) revert InvalidInput();

        id = betCount++;

        Bet storage b = _bets[id];
        b.creator = msg.sender;
        b.stake = msg.value;
        b.acceptanceDeadline = acceptanceDeadline;
        b.resultWindow = resultWindow;
        b.status = Status.Open;
        b.challenge = challenge;

        emit BetCreated(id, msg.sender, challenge, msg.value, acceptanceDeadline, resultWindow);
    }

    /// @notice Accept the challenge by matching the creator's stake.
    function acceptBet(uint256 id) external payable {
        Bet storage b = _bets[id];
        if (b.status != Status.Open) revert WrongStatus();
        if (block.timestamp > b.acceptanceDeadline) revert DeadlinePassed();
        if (msg.sender == b.creator) revert CannotAcceptOwnBet();
        if (msg.value != b.stake) revert IncorrectValue();

        b.opponent = msg.sender;
        b.status = Status.Accepted;
        b.resultDeadline = uint64(block.timestamp) + b.resultWindow;

        emit BetAccepted(id, msg.sender, b.resultDeadline);
    }

    /// @notice Either participant reports the result and who won.
    function submitResult(uint256 id, address claimedWinner, string calldata evidenceURI)
        external
    {
        Bet storage b = _bets[id];
        if (msg.sender != b.creator && msg.sender != b.opponent) revert NotParticipant();
        if (b.status != Status.Accepted) revert WrongStatus();
        if (claimedWinner != b.creator && claimedWinner != b.opponent) revert InvalidWinner();

        b.resultSubmitter = msg.sender;
        b.claimedWinner = claimedWinner;
        b.evidenceURI = evidenceURI;
        b.status = Status.ResultSubmitted;

        emit ResultSubmitted(id, msg.sender, claimedWinner, evidenceURI);
    }

    /// @notice The participant who did NOT submit the result confirms it, paying the winner.
    function confirmResult(uint256 id) external nonReentrant {
        Bet storage b = _bets[id];
        if (msg.sender != b.creator && msg.sender != b.opponent) revert NotParticipant();
        if (b.status != Status.ResultSubmitted) revert WrongStatus();
        if (msg.sender == b.resultSubmitter) revert CannotConfirmOwnSubmission();

        b.status = Status.Confirmed;
        uint256 payout = b.stake * 2;
        address winner = b.claimedWinner;

        emit ResultConfirmed(id, winner, payout);
        _sendOrQueue(winner, payout);
    }

    /// @notice The participant who did NOT submit the result disputes it instead.
    function disputeResult(uint256 id) external {
        Bet storage b = _bets[id];
        if (msg.sender != b.creator && msg.sender != b.opponent) revert NotParticipant();
        if (b.status != Status.ResultSubmitted) revert WrongStatus();
        if (msg.sender == b.resultSubmitter) revert CannotConfirmOwnSubmission();

        b.status = Status.Disputed;
        emit ResultDisputed(id, msg.sender);
    }

    /// @notice Hackathon arbiter resolves a disputed result.
    function resolveDispute(uint256 id, address winner) external nonReentrant onlyArbiter {
        Bet storage b = _bets[id];
        if (b.status != Status.Disputed) revert WrongStatus();
        if (winner != b.creator && winner != b.opponent) revert InvalidWinner();

        b.status = Status.Resolved;
        b.claimedWinner = winner;
        uint256 payout = b.stake * 2;

        emit DisputeResolved(id, winner, payout);
        _sendOrQueue(winner, payout);
    }

    /// @notice Creator cancels a bet nobody has accepted yet.
    function cancelBet(uint256 id) external nonReentrant {
        Bet storage b = _bets[id];
        if (msg.sender != b.creator) revert NotCreator();
        if (b.status != Status.Open) revert WrongStatus();

        b.status = Status.Cancelled;
        uint256 refund = b.stake;

        emit BetCancelled(id);
        _sendOrQueue(b.creator, refund);
    }

    /// @notice Creator reclaims their stake if nobody accepted before the deadline.
    function reclaimExpiredAcceptance(uint256 id) external nonReentrant {
        Bet storage b = _bets[id];
        if (msg.sender != b.creator) revert NotCreator();
        if (b.status != Status.Open) revert WrongStatus();
        if (block.timestamp <= b.acceptanceDeadline) revert DeadlineNotPassed();

        b.status = Status.Reclaimed;
        uint256 refund = b.stake;

        emit BetReclaimed(id, refund);
        _sendOrQueue(b.creator, refund);
    }

    /// @notice Either participant can trigger an even refund if no result was
    /// submitted within the result window — no fault, no winner, stakes returned.
    function reclaimAfterResultTimeout(uint256 id) external nonReentrant {
        Bet storage b = _bets[id];
        if (msg.sender != b.creator && msg.sender != b.opponent) revert NotParticipant();
        if (b.status != Status.Accepted) revert WrongStatus();
        if (block.timestamp <= b.resultDeadline) revert DeadlineNotPassed();

        b.status = Status.Reclaimed;
        uint256 refundEach = b.stake;

        emit BetReclaimed(id, refundEach);
        _sendOrQueue(b.creator, refundEach);
        _sendOrQueue(b.opponent, refundEach);
    }

    function getBet(uint256 id) external view returns (Bet memory) {
        return _bets[id];
    }
}
