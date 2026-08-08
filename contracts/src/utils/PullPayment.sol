// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @notice Escrow contracts pay out with a direct call first; if that call fails
/// (e.g. the recipient is a contract that reverts or runs out of gas), the funds
/// are credited to a withdrawable balance instead of being lost or blocking the
/// state transition that triggered the payout.
abstract contract PullPayment {
    mapping(address => uint256) public pendingWithdrawals;

    event PaymentQueued(address indexed payee, uint256 amount);
    event Withdrawn(address indexed payee, uint256 amount);

    error NoFundsDue();
    error WithdrawalFailed();

    /// @dev Attempts an immediate push payment with a fixed gas stipend; on failure,
    /// queues the amount for manual withdrawal so no accounting is ever lost.
    function _sendOrQueue(address payee, uint256 amount) internal {
        if (amount == 0) return;

        (bool success,) = payable(payee).call{value: amount, gas: 30_000}("");
        if (!success) {
            pendingWithdrawals[payee] += amount;
            emit PaymentQueued(payee, amount);
        }
    }

    function withdraw() external {
        uint256 amount = pendingWithdrawals[msg.sender];
        if (amount == 0) revert NoFundsDue();

        pendingWithdrawals[msg.sender] = 0;

        (bool success,) = payable(msg.sender).call{value: amount}("");
        if (!success) revert WithdrawalFailed();

        emit Withdrawn(msg.sender, amount);
    }
}
