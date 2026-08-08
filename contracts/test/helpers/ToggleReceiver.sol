// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @notice A contract whose ability to receive MON can be toggled, used to prove
/// that a failed push payment is queued and later becomes withdrawable once the
/// recipient can accept funds again.
contract ToggleReceiver {
    bool public accepting;

    function setAccepting(bool value) external {
        accepting = value;
    }

    receive() external payable {
        require(accepting, "not accepting");
    }

    function callFn(address target, bytes calldata data) external payable {
        (bool ok, bytes memory ret) = target.call{value: msg.value}(data);
        if (!ok) {
            assembly {
                revert(add(ret, 32), mload(ret))
            }
        }
    }
}
