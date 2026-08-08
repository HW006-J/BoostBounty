// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Test} from "forge-std/Test.sol";
import {RockPaperScissors} from "../src/RockPaperScissors.sol";

contract RockPaperScissorsTest is Test {
    RockPaperScissors rps;

    address creator = makeAddr("creator");
    address opponent = makeAddr("opponent");
    address stranger = makeAddr("stranger");

    uint256 constant STAKE = 1 ether;
    uint64 constant JOIN_WINDOW = 1 hours;
    uint64 constant REVEAL_WINDOW = 30 minutes;
    bytes32 constant SALT = keccak256("secret-salt");

    function setUp() public {
        rps = new RockPaperScissors();
        vm.deal(creator, 100 ether);
        vm.deal(opponent, 100 ether);
        vm.deal(stranger, 100 ether);
    }

    function _commit(RockPaperScissors.Move move, address who) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(move, SALT, who));
    }

    function _createGame(RockPaperScissors.Move creatorMove) internal returns (uint256 id) {
        bytes32 hash = _commit(creatorMove, creator);
        vm.prank(creator);
        id = rps.createGame{value: STAKE}(hash, JOIN_WINDOW, REVEAL_WINDOW);
    }

    // ---------- createGame ----------

    function test_CreateGame_StoresCommitAndEscrowsStake() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);

        RockPaperScissors.Game memory g = rps.getGame(id);
        assertEq(g.creator, creator);
        assertEq(g.stake, STAKE);
        assertEq(uint8(g.status), uint8(RockPaperScissors.Status.WaitingForOpponent));
        assertEq(address(rps).balance, STAKE);
    }

    function test_CreateGame_RevertsOnZeroStake() public {
        vm.prank(creator);
        vm.expectRevert(RockPaperScissors.InvalidInput.selector);
        rps.createGame(_commit(RockPaperScissors.Move.Rock, creator), JOIN_WINDOW, REVEAL_WINDOW);
    }

    // ---------- joinGame ----------

    function test_JoinGame_SetsOpponentAndMove() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(opponent);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Scissors);

        RockPaperScissors.Game memory g = rps.getGame(id);
        assertEq(g.opponent, opponent);
        assertEq(uint8(g.opponentMove), uint8(RockPaperScissors.Move.Scissors));
        assertEq(uint8(g.status), uint8(RockPaperScissors.Status.WaitingForReveal));
        assertEq(address(rps).balance, STAKE * 2);
    }

    function test_JoinGame_RevertsMismatchedStake() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(opponent);
        vm.expectRevert(RockPaperScissors.IncorrectValue.selector);
        rps.joinGame{value: STAKE - 1}(id, RockPaperScissors.Move.Scissors);
    }

    function test_JoinGame_RevertsSelfJoin() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(creator);
        vm.expectRevert(RockPaperScissors.CannotJoinOwnGame.selector);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Scissors);
    }

    function test_JoinGame_RevertsInvalidMove() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(opponent);
        vm.expectRevert(RockPaperScissors.InvalidMove.selector);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.None);
    }

    function test_JoinGame_RevertsAfterJoinDeadline() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.warp(block.timestamp + JOIN_WINDOW + 1);
        vm.prank(opponent);
        vm.expectRevert(RockPaperScissors.DeadlinePassed.selector);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Scissors);
    }

    // ---------- revealMove: outcomes ----------

    function test_RevealMove_CreatorWinsWithRockOverScissors() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(opponent);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Scissors);

        uint256 balBefore = creator.balance;
        vm.prank(creator);
        rps.revealMove(id, RockPaperScissors.Move.Rock, SALT);

        assertEq(creator.balance, balBefore + STAKE * 2);
        RockPaperScissors.Game memory g = rps.getGame(id);
        assertEq(g.winner, creator);
        assertEq(uint8(g.status), uint8(RockPaperScissors.Status.Resolved));
    }

    function test_RevealMove_OpponentWinsWithPaperOverRock() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(opponent);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Paper);

        uint256 balBefore = opponent.balance;
        vm.prank(creator);
        rps.revealMove(id, RockPaperScissors.Move.Rock, SALT);

        assertEq(opponent.balance, balBefore + STAKE * 2);
        RockPaperScissors.Game memory g = rps.getGame(id);
        assertEq(g.winner, opponent);
    }

    function test_RevealMove_TieRefundsBothStakes() public {
        uint256 id = _createGame(RockPaperScissors.Move.Paper);
        vm.prank(opponent);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Paper);

        uint256 creatorBalBefore = creator.balance;
        uint256 opponentBalBefore = opponent.balance;

        vm.prank(creator);
        rps.revealMove(id, RockPaperScissors.Move.Paper, SALT);

        assertEq(creator.balance, creatorBalBefore + STAKE);
        assertEq(opponent.balance, opponentBalBefore + STAKE);
        RockPaperScissors.Game memory g = rps.getGame(id);
        assertEq(g.winner, address(0));
    }

    function test_RevealMove_RevertsOnCommitMismatch() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(opponent);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Scissors);

        vm.prank(creator);
        vm.expectRevert(RockPaperScissors.CommitMismatch.selector);
        rps.revealMove(id, RockPaperScissors.Move.Paper, SALT);
    }

    function test_RevealMove_RevertsNotCreator() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(opponent);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Scissors);

        vm.prank(stranger);
        vm.expectRevert(RockPaperScissors.NotCreator.selector);
        rps.revealMove(id, RockPaperScissors.Move.Rock, SALT);
    }

    function test_RevealMove_RevertsAfterRevealDeadline() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(opponent);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Scissors);

        vm.warp(block.timestamp + REVEAL_WINDOW + 1);
        vm.prank(creator);
        vm.expectRevert(RockPaperScissors.DeadlinePassed.selector);
        rps.revealMove(id, RockPaperScissors.Move.Rock, SALT);
    }

    // ---------- claimRevealTimeout ----------

    function test_ClaimRevealTimeout_PaysOpponentFullPot() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(opponent);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Scissors);

        vm.warp(block.timestamp + REVEAL_WINDOW + 1);
        uint256 balBefore = opponent.balance;
        vm.prank(opponent);
        rps.claimRevealTimeout(id);

        assertEq(opponent.balance, balBefore + STAKE * 2);
    }

    function test_ClaimRevealTimeout_RevertsBeforeDeadline() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(opponent);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Scissors);

        vm.prank(opponent);
        vm.expectRevert(RockPaperScissors.DeadlineNotPassed.selector);
        rps.claimRevealTimeout(id);
    }

    function test_ClaimRevealTimeout_RevertsNotOpponent() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(opponent);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Scissors);
        vm.warp(block.timestamp + REVEAL_WINDOW + 1);

        vm.prank(stranger);
        vm.expectRevert(RockPaperScissors.NotOpponent.selector);
        rps.claimRevealTimeout(id);
    }

    // ---------- cancelGame ----------

    function test_CancelGame_RefundsCreator() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        uint256 balBefore = creator.balance;

        vm.prank(creator);
        rps.cancelGame(id);

        assertEq(creator.balance, balBefore + STAKE);
    }

    function test_CancelGame_RevertsAfterOpponentJoined() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        vm.prank(opponent);
        rps.joinGame{value: STAKE}(id, RockPaperScissors.Move.Scissors);

        vm.prank(creator);
        vm.expectRevert(RockPaperScissors.WrongStatus.selector);
        rps.cancelGame(id);
    }

    // ---------- opponent cannot see creator move before joining ----------

    function test_CommitHash_DoesNotRevealMoveOnChainBeforeReveal() public {
        uint256 id = _createGame(RockPaperScissors.Move.Rock);
        RockPaperScissors.Game memory g = rps.getGame(id);
        // Only the hash is stored; the plaintext move field is untouched pre-reveal.
        assertEq(uint8(g.revealedCreatorMove), uint8(RockPaperScissors.Move.None));
        assertTrue(g.commitHash != bytes32(0));
    }
}
