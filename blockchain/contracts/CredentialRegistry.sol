// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IUniversityRoleRegistry {
    function hasRole(bytes32 role, address account) external view returns (bool);
}

/**
 * @title CredentialRegistry
 * @notice Issues, verifies, and revokes verifiable university credential hashes and IPFS pointers.
 * @dev Enforces uniqueness of both credentialId and documentHash to prevent duplicate issuance.
 */
contract CredentialRegistry {
    bytes32 public constant UNIVERSITY_ADMIN_ROLE = keccak256("UNIVERSITY_ADMIN_ROLE");

    struct Credential {
        string studentId;
        string credentialType;
        string ipfsCID;
        bytes32 documentHash;
        uint256 issueDate;
        uint256 expiryDate;
        address issuer;
        bool isValid;
    }

    IUniversityRoleRegistry public immutable universityRegistry;

    mapping(string => Credential) private _credentials;
    mapping(bytes32 => bool) private _usedDocumentHashes;
    mapping(bytes32 => string) private _credentialIdByDocumentHash;
    mapping(string => string) public revocationReasons;

    event CredentialIssued(
        string indexed credentialIdIndex,
        string credentialId,
        string studentId,
        string credentialType,
        string ipfsCID,
        bytes32 indexed documentHash,
        address indexed issuer,
        uint256 issueDate,
        uint256 expiryDate
    );
    event CredentialRevoked(
        string indexed credentialIdIndex,
        string credentialId,
        address indexed revokedBy,
        string reason,
        uint256 timestamp
    );
    event CredentialVerified(
        string indexed credentialIdIndex,
        string credentialId,
        address indexed verifier,
        bool isCurrentlyValid,
        uint256 timestamp
    );

    error UnauthorizedAdmin(address caller);
    error InvalidCredentialInput();
    error DuplicateCredentialId(string credentialId);
    error DuplicateDocumentHash(bytes32 documentHash);
    error CredentialNotFound(string credentialId);
    error CredentialAlreadyRevoked(string credentialId);
    error InvalidExpiryDate(uint256 expiryDate);

    modifier onlyUniversityAdmin() {
        if (!universityRegistry.hasRole(UNIVERSITY_ADMIN_ROLE, msg.sender)) {
            revert UnauthorizedAdmin(msg.sender);
        }
        _;
    }

    constructor(address universityRegistryAddress) {
        if (universityRegistryAddress == address(0)) revert InvalidCredentialInput();
        universityRegistry = IUniversityRoleRegistry(universityRegistryAddress);
    }

    /**
     * @notice Issues a new credential on-chain (University Admin only).
     * @param expiryDate Unix timestamp when credential expires, or 0 for non-expiring credentials.
     */
    function issueCredential(
        string calldata credentialId,
        string calldata studentId,
        string calldata credentialType,
        string calldata ipfsCID,
        bytes32 documentHash,
        uint256 expiryDate
    ) external onlyUniversityAdmin {
        if (
            bytes(credentialId).length == 0 ||
            bytes(studentId).length == 0 ||
            bytes(credentialType).length == 0 ||
            bytes(ipfsCID).length == 0 ||
            documentHash == bytes32(0)
        ) {
            revert InvalidCredentialInput();
        }

        if (_credentials[credentialId].issueDate != 0) {
            revert DuplicateCredentialId(credentialId);
        }

        if (_usedDocumentHashes[documentHash]) {
            revert DuplicateDocumentHash(documentHash);
        }

        if (expiryDate != 0 && expiryDate <= block.timestamp) {
            revert InvalidExpiryDate(expiryDate);
        }

        _credentials[credentialId] = Credential({
            studentId: studentId,
            credentialType: credentialType,
            ipfsCID: ipfsCID,
            documentHash: documentHash,
            issueDate: block.timestamp,
            expiryDate: expiryDate,
            issuer: msg.sender,
            isValid: true
        });

        _usedDocumentHashes[documentHash] = true;
        _credentialIdByDocumentHash[documentHash] = credentialId;

        emit CredentialIssued(
            credentialId,
            credentialId,
            studentId,
            credentialType,
            ipfsCID,
            documentHash,
            msg.sender,
            block.timestamp,
            expiryDate
        );
    }

    /**
     * @notice Publicly verifies a credential's metadata and live validity (revocation + expiry).
     */
    function verifyCredential(string calldata credentialId)
        public
        view
        returns (
            string memory studentId,
            string memory credentialType,
            string memory ipfsCID,
            bytes32 documentHash,
            uint256 issueDate,
            uint256 expiryDate,
            address issuer,
            bool isValid,
            bool isExpired
        )
    {
        Credential memory cred = _credentials[credentialId];
        if (cred.issueDate == 0) revert CredentialNotFound(credentialId);

        isExpired = (cred.expiryDate != 0 && block.timestamp > cred.expiryDate);
        bool currentlyValid = cred.isValid && !isExpired;

        return (
            cred.studentId,
            cred.credentialType,
            cred.ipfsCID,
            cred.documentHash,
            cred.issueDate,
            cred.expiryDate,
            cred.issuer,
            currentlyValid,
            isExpired
        );
    }

    /**
     * @notice Compares an uploaded SHA-256 document hash against the stored credential hash.
     */
    function verifyDocumentHash(string calldata credentialId, bytes32 uploadedHash)
        public
        view
        returns (bool hashMatches, bool isCurrentlyValid)
    {
        Credential memory cred = _credentials[credentialId];
        if (cred.issueDate == 0) revert CredentialNotFound(credentialId);

        bool expired = (cred.expiryDate != 0 && block.timestamp > cred.expiryDate);
        hashMatches = (cred.documentHash == uploadedHash);
        isCurrentlyValid = cred.isValid && !expired;
    }

    /**
     * @notice Finds the credential associated with an original document hash.
     * @dev Duplicate-hash rejection makes each non-zero hash map to at most one credential.
     */
    function verifyDocumentHash(bytes32 documentHash)
        external
        view
        returns (bool hashExists, string memory credentialId)
    {
        credentialId = _credentialIdByDocumentHash[documentHash];
        hashExists = bytes(credentialId).length != 0;
    }

    /**
     * @notice Emits an auditable on-chain CredentialVerified event for verification tracking.
     */
    function recordVerification(string calldata credentialId) external returns (bool isCurrentlyValid) {
        Credential memory cred = _credentials[credentialId];
        if (cred.issueDate == 0) revert CredentialNotFound(credentialId);

        bool expired = (cred.expiryDate != 0 && block.timestamp > cred.expiryDate);
        isCurrentlyValid = cred.isValid && !expired;

        emit CredentialVerified(credentialId, credentialId, msg.sender, isCurrentlyValid, block.timestamp);
    }

    /**
     * @notice Revokes a previously issued credential with an explicit reason (University Admin only).
     */
    function revokeCredential(string calldata credentialId, string calldata reason)
        external
        onlyUniversityAdmin
    {
        Credential storage cred = _credentials[credentialId];
        if (cred.issueDate == 0) revert CredentialNotFound(credentialId);
        if (!cred.isValid) revert CredentialAlreadyRevoked(credentialId);
        if (bytes(reason).length == 0) revert InvalidCredentialInput();

        cred.isValid = false;
        revocationReasons[credentialId] = reason;

        emit CredentialRevoked(credentialId, credentialId, msg.sender, reason, block.timestamp);
    }

    /**
     * @notice Checks whether a document hash has already been registered on-chain.
     */
    function isDocumentHashUsed(bytes32 documentHash) external view returns (bool) {
        return _usedDocumentHashes[documentHash];
    }
}
