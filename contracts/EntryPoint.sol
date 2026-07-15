// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface IAccount {
    function validateUserOp(
        bytes calldata userOp,
        bytes32 userOpHash,
        uint256 missingAccountFunds
    ) external returns (uint256 validationData);
}

contract EntryPoint {
    function handleOps(bytes[] calldata opDatas, address payable beneficiary) external returns (uint256) {
        uint256 totalGasUsed = 0;
        for (uint256 i = 0; i < opDatas.length; i++) {
            totalGasUsed += _executeOp(opDatas[i]);
        }
        return totalGasUsed;
    }

    function _executeOp(bytes calldata opData) internal returns (uint256) {
        // Decode: sender, nonce, initCode, callData, ...
        (
            address sender,
            uint256 nonce,
            bytes memory initCode,
            bytes memory callData,
            uint256 callGasLimit,
            uint256 verificationGasLimit,
            ,
            ,
            ,
            ,
            bytes memory signature
        ) = abi.decode(opData, (address, uint256, bytes, bytes, uint256, uint256, uint256, uint256, uint256, bytes, bytes));

        bytes32 userOpHash = keccak256(
            abi.encodePacked(
                keccak256(abi.encode(sender, nonce, initCode, callData)),
                address(this),
                block.chainid
            )
        );

        uint256 validationData = IAccount(sender).validateUserOp{gas: verificationGasLimit}(
            opData, userOpHash, 0
        );
        require(validationData == 0, "validation failed");

        (bool success, ) = sender.call{gas: callGasLimit}(callData);
        require(success, "execution failed");

        return verificationGasLimit + callGasLimit;
    }

    function getUserOpHash(
        address sender,
        uint256 nonce,
        bytes calldata initCode,
        bytes calldata callData
    ) external view returns (bytes32) {
        return keccak256(
            abi.encodePacked(
                keccak256(abi.encode(sender, nonce, initCode, callData)),
                address(this),
                block.chainid
            )
        );
    }
}
