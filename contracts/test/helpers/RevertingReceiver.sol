// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @notice A contract that always rejects incoming MON, used to exercise the
/// pull-payment fallback path on the escrow contracts.
contract RevertingReceiver {
    receive() external payable {
        revert("nope");
    }

    function callWithdraw(address target) external {
        (bool ok,) = target.call(abi.encodeWithSignature("withdraw()"));
        require(ok, "withdraw failed");
    }
}
