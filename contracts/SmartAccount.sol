// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface IAccount {
    function validateUserOp(
        bytes calldata userOp,
        bytes32 userOpHash,
        uint256 missingAccountFunds
    ) external returns (uint256 validationData);
}

contract SmartAccount is IAccount {
    address public owner;
    address public entryPoint;
    bool public initialized;

    event UserOpValidated(address indexed sender, bytes32 userOpHash);
    event Executed(address indexed target, uint256 value, bytes data, bool success);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    modifier onlyEntryPoint() {
        require(msg.sender == entryPoint, "not entry point");
        _;
    }

    constructor(address _entryPoint, address _owner) {
        entryPoint = _entryPoint;
        owner = _owner;
        initialized = true;
    }

    function validateUserOp(
        bytes calldata userOp,
        bytes32 userOpHash,
        uint256 missingAccountFunds
    ) external onlyEntryPoint returns (uint256) {
        // Decode sender for validation
        (address sender, , , , , , , , , , ) = abi.decode(
            userOp,
            (address, uint256, bytes, bytes, uint256, uint256, uint256, uint256, uint256, bytes, bytes)
        );

        require(sender == address(this), "sender mismatch");

        if (missingAccountFunds > 0) {
            (bool sent, ) = payable(msg.sender).call{value: missingAccountFunds}("");
            require(sent, "refund failed");
        }

        emit UserOpValidated(sender, userOpHash);
        return 0;
    }

    function execute(address target, uint256 value, bytes calldata data) external onlyOwner returns (bool success) {
        (success, ) = target.call{value: value}(data);
        require(success, "execution failed");
        emit Executed(target, value, data, success);
    }

    function executeBatch(
        address[] calldata targets,
        uint256[] calldata values,
        bytes[] calldata datas
    ) external onlyOwner {
        require(targets.length == values.length && values.length == datas.length, "length mismatch");
        for (uint256 i = 0; i < targets.length; i++) {
            (bool success, ) = targets[i].call{value: values[i]}(datas[i]);
            require(success, "batch execution failed");
            emit Executed(targets[i], values[i], datas[i], success);
        }
    }

    receive() external payable {}
}
