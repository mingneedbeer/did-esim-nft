// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";

contract ESimNFT is ERC721 {
    uint256 private _nextTokenId;

    struct ESimProfile {
        string iccid;
        string imsi;
        string mcc;
        string mnc;
        string carrierName;
        string did;
        uint64 activatedAt;
        uint64 expiresAt;
        bool isActive;
    }

    struct MintParams {
        address to;
        string iccid;
        string imsi;
        string mcc;
        string mnc;
        string carrierName;
        string did;
        uint64 expiresAt;
    }

    mapping(uint256 => ESimProfile) public profiles;

    event ESIMinted(uint256 indexed tokenId, address indexed to, string iccid, string did);
    event ESIMDeactivated(uint256 indexed tokenId);

    constructor() ERC721("eSIM NFT", "ESIM") {}

    function mint(MintParams calldata params) external returns (uint256) {
        uint256 tokenId = _nextTokenId++;
        _mint(params.to, tokenId);

        profiles[tokenId] = ESimProfile({
            iccid: params.iccid,
            imsi: params.imsi,
            mcc: params.mcc,
            mnc: params.mnc,
            carrierName: params.carrierName,
            did: params.did,
            activatedAt: uint64(block.timestamp),
            expiresAt: params.expiresAt,
            isActive: true
        });

        emit ESIMinted(tokenId, params.to, params.iccid, params.did);
        return tokenId;
    }

    function deactivate(uint256 tokenId) external {
        require(msg.sender == ownerOf(tokenId), "not owner");
        profiles[tokenId].isActive = false;
        emit ESIMDeactivated(tokenId);
    }

    function getProfile(uint256 tokenId) external view returns (ESimProfile memory) {
        return profiles[tokenId];
    }
}
