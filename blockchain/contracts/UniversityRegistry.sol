// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title UniversityRegistry
 * @notice Manages institutional roles and non-PII account registrations for universities,
 *         departments, faculty members, and students.
 * @dev No personal data (names, emails, documents) is stored on-chain.
 */
contract UniversityRegistry is AccessControl {
    bytes32 public constant UNIVERSITY_ADMIN_ROLE = keccak256("UNIVERSITY_ADMIN_ROLE");
    bytes32 public constant FACULTY_ROLE = keccak256("FACULTY_ROLE");
    bytes32 public constant DEPARTMENT_ROLE = keccak256("DEPARTMENT_ROLE");
    bytes32 public constant STUDENT_ROLE = keccak256("STUDENT_ROLE");

    struct UniversityMetadata {
        string universityCode;
        bool registered;
        uint256 registeredAt;
    }

    mapping(address => UniversityMetadata) public universities;
    mapping(address => bytes32) public departmentCodeHashes;
    mapping(address => bytes32) public studentIdHashes;

    event UniversityRegistered(address indexed adminAccount, string universityCode, uint256 timestamp);
    event FacultyRegistered(address indexed facultyAccount, bytes32 indexed departmentCodeHash, uint256 timestamp);
    event DepartmentRegistered(address indexed departmentAccount, bytes32 indexed departmentCodeHash, uint256 timestamp);
    event StudentRegistered(address indexed studentAccount, bytes32 indexed studentIdHash, uint256 timestamp);

    error ZeroAddress();
    error EmptyIdentifier();

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(UNIVERSITY_ADMIN_ROLE, msg.sender);
    }

    /**
     * @notice Registers a university administrator wallet and grants UNIVERSITY_ADMIN_ROLE.
     * @param adminAccount Wallet address of the university administrator.
     * @param universityCode Short institutional code (e.g., "UNI-001").
     */
    function registerUniversity(address adminAccount, string calldata universityCode)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        if (adminAccount == address(0)) revert ZeroAddress();
        if (bytes(universityCode).length == 0) revert EmptyIdentifier();

        universities[adminAccount] = UniversityMetadata({
            universityCode: universityCode,
            registered: true,
            registeredAt: block.timestamp
        });

        _grantRole(UNIVERSITY_ADMIN_ROLE, adminAccount);
        emit UniversityRegistered(adminAccount, universityCode, block.timestamp);
    }

    /**
     * @notice Registers a faculty wallet and grants FACULTY_ROLE.
     * @param facultyAccount Wallet address of the faculty member.
     * @param departmentCode Institutional department code (hashed on-chain).
     */
    function registerFaculty(address facultyAccount, string calldata departmentCode)
        external
        onlyRole(UNIVERSITY_ADMIN_ROLE)
    {
        if (facultyAccount == address(0)) revert ZeroAddress();
        if (bytes(departmentCode).length == 0) revert EmptyIdentifier();

        bytes32 deptHash = keccak256(bytes(departmentCode));
        departmentCodeHashes[facultyAccount] = deptHash;
        _grantRole(FACULTY_ROLE, facultyAccount);

        emit FacultyRegistered(facultyAccount, deptHash, block.timestamp);
    }

    /**
     * @notice Registers a department reviewer wallet and grants DEPARTMENT_ROLE.
     * @param departmentAccount Wallet address of the department reviewer.
     * @param departmentCode Institutional department code (hashed on-chain).
     */
    function registerDepartment(address departmentAccount, string calldata departmentCode)
        external
        onlyRole(UNIVERSITY_ADMIN_ROLE)
    {
        if (departmentAccount == address(0)) revert ZeroAddress();
        if (bytes(departmentCode).length == 0) revert EmptyIdentifier();

        bytes32 deptHash = keccak256(bytes(departmentCode));
        departmentCodeHashes[departmentAccount] = deptHash;
        _grantRole(DEPARTMENT_ROLE, departmentAccount);

        emit DepartmentRegistered(departmentAccount, deptHash, block.timestamp);
    }

    /**
     * @notice Registers a student wallet and grants STUDENT_ROLE.
     * @param studentAccount Wallet address of the student.
     * @param studentId University-assigned student ID (hashed on-chain).
     */
    function registerStudent(address studentAccount, string calldata studentId)
        external
        onlyRole(UNIVERSITY_ADMIN_ROLE)
    {
        if (studentAccount == address(0)) revert ZeroAddress();
        if (bytes(studentId).length == 0) revert EmptyIdentifier();

        bytes32 idHash = keccak256(bytes(studentId));
        studentIdHashes[studentAccount] = idHash;
        _grantRole(STUDENT_ROLE, studentAccount);

        emit StudentRegistered(studentAccount, idHash, block.timestamp);
    }
}
