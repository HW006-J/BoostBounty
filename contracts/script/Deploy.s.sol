// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Script, console} from "forge-std/Script.sol";
import {GamingRequestEscrow} from "../src/GamingRequestEscrow.sol";
import {FriendBetEscrow} from "../src/FriendBetEscrow.sol";
import {RockPaperScissors} from "../src/RockPaperScissors.sol";

/// @notice Deploys all three BoostBounty escrow contracts. The deployer address
/// is used as the hackathon arbiter unless ARBITER_ADDRESS is set in the env.
contract Deploy is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);
        address arbiter = vm.envOr("ARBITER_ADDRESS", deployer);

        vm.startBroadcast(deployerKey);

        GamingRequestEscrow requestEscrow = new GamingRequestEscrow(arbiter);
        FriendBetEscrow betEscrow = new FriendBetEscrow(arbiter);
        RockPaperScissors rps = new RockPaperScissors();

        vm.stopBroadcast();

        console.log("Arbiter:", arbiter);
        console.log("GamingRequestEscrow:", address(requestEscrow));
        console.log("FriendBetEscrow:", address(betEscrow));
        console.log("RockPaperScissors:", address(rps));
    }
}
