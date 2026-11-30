// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IUniversityRegistry {
    function hasRole(bytes32 role, address account) external view returns (bool);
}

/**
 * @title AcademicRecordRegistry
 * @notice Manages tamper-evident academic record hashes and multi-stage institutional approval
 *         (Created -> Approved -> Finalized).
 * @dev Only hashes, IPFS CIDs, institutional IDs, and status transitions are stored on-chain.
 */
contract AcademicRecordRegistry {
    bytes32 public constant UNIVERSITY_ADMIN_ROLE = keccak256("UNIVERSITY_ADMIN_ROLE");
    bytes32 public constant FACULTY_ROLE = keccak256("FACULTY_ROLE");
    bytes32 public constant DEPARTMENT_ROLE = keccak256("DEPARTMENT_ROLE");

    enum RecordStatus {
        Created,
        Approved,
        Finalized
    }

    struct AcademicRecord {
        string studentId;
        string recordType;
        string ipfsCID;
        bytes32 documentHash;
        uint256 createdAt;
        RecordStatus status;
    }

    IUniversityRegistry public immutable universityRegistry;
    uint256 private _nextRecordId = 1;

    mapping(uint256 => AcademicRecord) private _records;
    mapping(string => uint256[]) private _studentRecordIds;

    event RecordCreated(
        uint256 indexed recordId,
        string studentId,
        string recordType,
        string ipfsCID,
        bytes32 indexed documentHash,
        address indexed createdBy,
        uint256 timestamp
    );
    event RecordApproved(uint256 indexed recordId, address indexed approvedBy, uint256 timestamp);
    event RecordFinalized(uint256 indexed recordId, address indexed finalizedBy, uint256 timestamp);

    error UnauthorizedRole(bytes32 requiredRole, address caller);
    error InvalidInput();
    error RecordNotFound(uint256 recordId);
    error InvalidStatusTransition(RecordStatus currentStatus, RecordStatus expectedStatus);

    modifier onlyRegistryRole(bytes32 role) {
        if (!universityRegistry.hasRole(role, msg.sender)) {
            revert UnauthorizedRole(role, msg.sender);
        }
        _;
    }

    constructor(address universityRegistryAddress) {
        if (universityRegistryAddress == address(0)) revert InvalidInput();
        universityRegistry = IUniversityRegistry(universityRegistryAddress);
    }

    /**
     * @notice Creates a new academic record in Created status (Faculty only).
     */
    function createRecord(
        string calldata studentId,
        string calldata recordType,
        string calldata ipfsCID,
        bytes32 documentHash
    ) external onlyRegistryRole(FACULTY_ROLE) returns (uint256 recordId) {
        if (
            bytes(studentId).length == 0 ||
            bytes(recordType).length == 0 ||
            bytes(ipfsCID).length == 0 ||
            documentHash == bytes32(0)
        ) {
            revert InvalidInput();
        }

        recordId = _nextRecordId++;
        _records[recordId] = AcademicRecord({
            studentId: studentId,
            recordType: recordType,
            ipfsCID: ipfsCID,
            documentHash: documentHash,
            createdAt: block.timestamp,
            status: RecordStatus.Created
        });

        _studentRecordIds[studentId].push(recordId);

        emit RecordCreated(
            recordId,
            studentId,
            recordType,
            ipfsCID,
            documentHash,
            msg.sender,
            block.timestamp
        );
    }

    /**
     * @notice Approves a Created academic record (Department only).
     */
    function approveRecord(uint256 recordId) external {
        bool isDepartment = universityRegistry.hasRole(DEPARTMENT_ROLE, msg.sender);
        bool isUniversityAdmin = universityRegistry.hasRole(UNIVERSITY_ADMIN_ROLE, msg.sender);
        if (!isDepartment && !isUniversityAdmin) {
            revert UnauthorizedRole(DEPARTMENT_ROLE, msg.sender);
        }

        AcademicRecord storage record = _records[recordId];
        if (record.createdAt == 0) revert RecordNotFound(recordId);
        if (record.status != RecordStatus.Created) {
            revert InvalidStatusTransition(record.status, RecordStatus.Created);
        }

        record.status = RecordStatus.Approved;
        emit RecordApproved(recordId, msg.sender, block.timestamp);
    }

    /**
     * @notice Finalizes an Approved academic record (University Admin only).
     */
    function finalizeRecord(uint256 recordId) external onlyRegistryRole(UNIVERSITY_ADMIN_ROLE) {
        AcademicRecord storage record = _records[recordId];
        if (record.createdAt == 0) revert RecordNotFound(recordId);
        if (record.status != RecordStatus.Approved) {
            revert InvalidStatusTransition(record.status, RecordStatus.Approved);
        }

        record.status = RecordStatus.Finalized;
        emit RecordFinalized(recordId, msg.sender, block.timestamp);
    }

    /**
     * @notice Returns full metadata for an academic record.
     */
    function getRecord(uint256 recordId) external view returns (AcademicRecord memory) {
        AcademicRecord memory record = _records[recordId];
        if (record.createdAt == 0) revert RecordNotFound(recordId);
        return record;
    }

    /**
     * @notice Returns all record IDs associated with a student ID.
     */
    function getStudentRecordIds(string calldata studentId) external view returns (uint256[] memory) {
        return _studentRecordIds[studentId];
    }

    /**
     * @notice Returns total number of academic records created.
     */
    function totalRecords() external view returns (uint256) {
        return _nextRecordId - 1;
    }
}
