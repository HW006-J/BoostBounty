// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {ReentrancyGuard} from "./utils/ReentrancyGuard.sol";
import {PullPayment} from "./utils/PullPayment.sol";

/// @title RockPaperScissors
/// @notice Instant-play arcade game with matching MON stakes. The creator commits
/// to a hidden move (commit-reveal) so the opponent can never see it before
/// choosing their own move. The creator then reveals to settle the game.
contract RockPaperScissors is ReentrancyGuard, PullPayment {
    enum Move {
        None,
        Rock,
        Paper,
        Scissors
    }

    enum Status {
        WaitingForOpponent,
        WaitingForReveal,
        Resolved,
        Cancelled,
        TimedOut
    }

    struct Game {
        address creator;
        address opponent;
        uint256 stake;
        bytes32 commitHash;
        Move opponentMove;
        Move revealedCreatorMove;
        Status status;
        uint64 joinDeadline;
        uint64 revealWindow;
        uint64 revealDeadline;
        address winner;
    }

    uint256 public gameCount;
    mapping(uint256 => Game) private _games;

    event GameCreated(
        uint256 indexed id, address indexed creator, uint256 stake, uint64 joinDeadline
    );
    event GameJoined(
        uint256 indexed id, address indexed opponent, Move opponentMove, uint64 revealDeadline
    );
    event GameRevealed(
        uint256 indexed id, Move creatorMove, Move opponentMove, address winner, uint256 payout
    );
    event GameCancelled(uint256 indexed id);
    event GameTimedOut(uint256 indexed id, address indexed winner, uint256 payout);

    error WrongStatus();
    error NotCreator();
    error NotOpponent();
    error DeadlinePassed();
    error DeadlineNotPassed();
    error IncorrectValue();
    error InvalidMove();
    error InvalidInput();
    error CommitMismatch();
    error CannotJoinOwnGame();

    /// @notice Create a game by committing to a hidden move: keccak256(move, salt, creator).
    function createGame(bytes32 commitHash, uint64 joinWindow, uint64 revealWindow)
        external
        payable
        returns (uint256 id)
    {
        if (msg.value == 0) revert InvalidInput();
        if (commitHash == bytes32(0)) revert InvalidInput();
        if (joinWindow == 0 || revealWindow == 0) revert InvalidInput();

        id = gameCount++;

        Game storage g = _games[id];
        g.creator = msg.sender;
        g.stake = msg.value;
        g.commitHash = commitHash;
        g.status = Status.WaitingForOpponent;
        g.joinDeadline = uint64(block.timestamp) + joinWindow;
        g.revealWindow = revealWindow;

        emit GameCreated(id, msg.sender, msg.value, g.joinDeadline);
    }

    /// @notice Join a game with a plain (non-hidden) move, matching the stake.
    function joinGame(uint256 id, Move move) external payable {
        Game storage g = _games[id];
        if (g.status != Status.WaitingForOpponent) revert WrongStatus();
        if (block.timestamp > g.joinDeadline) revert DeadlinePassed();
        if (msg.sender == g.creator) revert CannotJoinOwnGame();
        if (msg.value != g.stake) revert IncorrectValue();
        if (move != Move.Rock && move != Move.Paper && move != Move.Scissors) {
            revert InvalidMove();
        }

        g.opponent = msg.sender;
        g.opponentMove = move;
        g.status = Status.WaitingForReveal;
        g.revealDeadline = uint64(block.timestamp) + g.revealWindow;

        emit GameJoined(id, msg.sender, move, g.revealDeadline);
    }

    /// @notice Creator reveals their committed move; the game settles immediately.
    function revealMove(uint256 id, Move move, bytes32 salt) external nonReentrant {
        Game storage g = _games[id];
        if (msg.sender != g.creator) revert NotCreator();
        if (g.status != Status.WaitingForReveal) revert WrongStatus();
        if (block.timestamp > g.revealDeadline) revert DeadlinePassed();
        if (move != Move.Rock && move != Move.Paper && move != Move.Scissors) {
            revert InvalidMove();
        }
        if (keccak256(abi.encodePacked(move, salt, msg.sender)) != g.commitHash) {
            revert CommitMismatch();
        }

        g.revealedCreatorMove = move;
        g.status = Status.Resolved;

        uint8 outcome = _outcome(move, g.opponentMove);
        uint256 pot = g.stake * 2;
        address winner;

        if (outcome == 0) {
            g.winner = address(0);
            emit GameRevealed(id, move, g.opponentMove, address(0), pot);
            _sendOrQueue(g.creator, g.stake);
            _sendOrQueue(g.opponent, g.stake);
            return;
        } else if (outcome == 1) {
            winner = g.creator;
        } else {
            winner = g.opponent;
        }

        g.winner = winner;
        emit GameRevealed(id, move, g.opponentMove, winner, pot);
        _sendOrQueue(winner, pot);
    }

    /// @notice If the creator never reveals in time, the opponent claims the full pot.
    function claimRevealTimeout(uint256 id) external nonReentrant {
        Game storage g = _games[id];
        if (msg.sender != g.opponent) revert NotOpponent();
        if (g.status != Status.WaitingForReveal) revert WrongStatus();
        if (block.timestamp <= g.revealDeadline) revert DeadlineNotPassed();

        g.status = Status.TimedOut;
        g.winner = g.opponent;
        uint256 pot = g.stake * 2;

        emit GameTimedOut(id, g.opponent, pot);
        _sendOrQueue(g.opponent, pot);
    }

    /// @notice Creator cancels an unjoined game and reclaims their stake.
    function cancelGame(uint256 id) external nonReentrant {
        Game storage g = _games[id];
        if (msg.sender != g.creator) revert NotCreator();
        if (g.status != Status.WaitingForOpponent) revert WrongStatus();

        g.status = Status.Cancelled;
        uint256 refund = g.stake;

        emit GameCancelled(id);
        _sendOrQueue(g.creator, refund);
    }

    /// @dev 0 = tie, 1 = `a` (creator) wins, 2 = `b` (opponent) wins.
    function _outcome(Move a, Move b) private pure returns (uint8) {
        if (a == b) return 0;
        if (
            (a == Move.Rock && b == Move.Scissors) || (a == Move.Scissors && b == Move.Paper)
                || (a == Move.Paper && b == Move.Rock)
        ) {
            return 1;
        }
        return 2;
    }

    function getGame(uint256 id) external view returns (Game memory) {
        return _games[id];
    }

    /// @notice Convenience helper for the frontend to compute a commit hash locally.
    function computeCommitHash(Move move, bytes32 salt, address creator)
        external
        pure
        returns (bytes32)
    {
        return keccak256(abi.encodePacked(move, salt, creator));
    }
}
