const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("University Academic Records & Credential Verification System", function () {
  let universityRegistry;
  let academicRecordRegistry;
  let credentialRegistry;
  let deployer, admin2, faculty, department, student, outsider;

  const sampleHash1 = ethers.keccak256(ethers.toUtf8Bytes("academic-transcript-1.pdf"));
  const sampleHash2 = ethers.keccak256(ethers.toUtf8Bytes("degree-certificate-1.pdf"));
  const tamperedHash = ethers.keccak256(ethers.toUtf8Bytes("tampered-certificate.pdf"));

  beforeEach(async function () {
    [deployer, admin2, faculty, department, student, outsider] = await ethers.getSigners();

    const UniversityRegistry = await ethers.getContractFactory("UniversityRegistry");
    universityRegistry = await UniversityRegistry.deploy();
    await universityRegistry.waitForDeployment();

    const AcademicRecordRegistry = await ethers.getContractFactory("AcademicRecordRegistry");
    academicRecordRegistry = await AcademicRecordRegistry.deploy(
      await universityRegistry.getAddress()
    );
    await academicRecordRegistry.waitForDeployment();

    const CredentialRegistry = await ethers.getContractFactory("CredentialRegistry");
    credentialRegistry = await CredentialRegistry.deploy(
      await universityRegistry.getAddress()
    );
    await credentialRegistry.waitForDeployment();

    // Register institutional actors
    await universityRegistry.registerFaculty(faculty.address, "CSE");
    await universityRegistry.registerDepartment(department.address, "CSE");
    await universityRegistry.registerStudent(student.address, "STU-2026-001");
  });

  describe("1. UniversityRegistry Role Management", function () {
    it("should grant DEFAULT_ADMIN_ROLE and UNIVERSITY_ADMIN_ROLE to deployer", async function () {
      const defaultAdminRole = await universityRegistry.DEFAULT_ADMIN_ROLE();
      const uniAdminRole = await universityRegistry.UNIVERSITY_ADMIN_ROLE();

      expect(await universityRegistry.hasRole(defaultAdminRole, deployer.address)).to.equal(true);
      expect(await universityRegistry.hasRole(uniAdminRole, deployer.address)).to.equal(true);
    });

    it("should allow DEFAULT_ADMIN to register another university admin", async function () {
      await expect(universityRegistry.registerUniversity(admin2.address, "UNI-MIT-01"))
        .to.emit(universityRegistry, "UniversityRegistered");

      const uniAdminRole = await universityRegistry.UNIVERSITY_ADMIN_ROLE();
      expect(await universityRegistry.hasRole(uniAdminRole, admin2.address)).to.equal(true);
    });

    it("should assign FACULTY, DEPARTMENT, and STUDENT roles properly", async function () {
      const facultyRole = await universityRegistry.FACULTY_ROLE();
      const deptRole = await universityRegistry.DEPARTMENT_ROLE();
      const studentRole = await universityRegistry.STUDENT_ROLE();

      expect(await universityRegistry.hasRole(facultyRole, faculty.address)).to.equal(true);
      expect(await universityRegistry.hasRole(deptRole, department.address)).to.equal(true);
      expect(await universityRegistry.hasRole(studentRole, student.address)).to.equal(true);
    });

    it("should prevent non-admin accounts from registering faculty or students", async function () {
      await expect(
        universityRegistry.connect(faculty).registerStudent(outsider.address, "STU-999")
      ).to.be.reverted;

      await expect(
        universityRegistry.connect(outsider).registerFaculty(outsider.address, "ECE")
      ).to.be.reverted;
    });
  });

  describe("2. AcademicRecordRegistry Approval Workflow & Role Enforcement", function () {
    it("should allow faculty to create a record in Created status", async function () {
      await expect(
        academicRecordRegistry
          .connect(faculty)
          .createRecord("STU-2026-001", "Semester-8 Transcript", "QmTestRecordCid1", sampleHash1)
      ).to.emit(academicRecordRegistry, "RecordCreated");

      const record = await academicRecordRegistry.getRecord(1);
      expect(record.studentId).to.equal("STU-2026-001");
      expect(record.recordType).to.equal("Semester-8 Transcript");
      expect(record.ipfsCID).to.equal("QmTestRecordCid1");
      expect(record.documentHash).to.equal(sampleHash1);
      expect(record.status).to.equal(0); // RecordStatus.Created
    });

    it("should reject record creation by non-faculty (student or outsider)", async function () {
      await expect(
        academicRecordRegistry
          .connect(student)
          .createRecord("STU-2026-001", "Transcript", "QmTestCid", sampleHash1)
      ).to.be.revertedWithCustomError(academicRecordRegistry, "UnauthorizedRole");

      await expect(
        academicRecordRegistry
          .connect(outsider)
          .createRecord("STU-2026-001", "Transcript", "QmTestCid", sampleHash1)
      ).to.be.revertedWithCustomError(academicRecordRegistry, "UnauthorizedRole");
    });

    it("should prevent a student or faculty from approving a record", async function () {
      await academicRecordRegistry
        .connect(faculty)
        .createRecord("STU-2026-001", "Transcript", "QmTestCid", sampleHash1);

      await expect(
        academicRecordRegistry.connect(student).approveRecord(1)
      ).to.be.revertedWithCustomError(academicRecordRegistry, "UnauthorizedRole");

      await expect(
        academicRecordRegistry.connect(faculty).approveRecord(1)
      ).to.be.revertedWithCustomError(academicRecordRegistry, "UnauthorizedRole");
    });

    it("should restrict approval to department reviewers", async function () {
      await academicRecordRegistry
        .connect(faculty)
        .createRecord("STU-2026-001", "Transcript", "QmTestCid", sampleHash1);

      await expect(
        academicRecordRegistry.connect(deployer).approveRecord(1)
      ).to.be.revertedWithCustomError(academicRecordRegistry, "UnauthorizedRole");

      await expect(academicRecordRegistry.connect(department).approveRecord(1))
        .to.emit(academicRecordRegistry, "RecordApproved");
      expect((await academicRecordRegistry.getRecord(1)).status).to.equal(1);
    });

    it("should enforce Created -> Approved -> Finalized transitions strictly", async function () {
      await academicRecordRegistry
        .connect(faculty)
        .createRecord("STU-2026-001", "Transcript", "QmTestCid", sampleHash1);

      // Cannot finalize directly from Created
      await expect(
        academicRecordRegistry.connect(deployer).finalizeRecord(1)
      ).to.be.revertedWithCustomError(academicRecordRegistry, "InvalidStatusTransition");

      // Department approves
      await expect(academicRecordRegistry.connect(department).approveRecord(1))
        .to.emit(academicRecordRegistry, "RecordApproved");

      let record = await academicRecordRegistry.getRecord(1);
      expect(record.status).to.equal(1); // Approved

      // Cannot re-approve an already Approved record
      await expect(
        academicRecordRegistry.connect(department).approveRecord(1)
      ).to.be.revertedWithCustomError(academicRecordRegistry, "InvalidStatusTransition");

      // Department cannot finalize
      await expect(
        academicRecordRegistry.connect(department).finalizeRecord(1)
      ).to.be.revertedWithCustomError(academicRecordRegistry, "UnauthorizedRole");

      // University Admin finalizes
      await expect(academicRecordRegistry.connect(deployer).finalizeRecord(1))
        .to.emit(academicRecordRegistry, "RecordFinalized");

      record = await academicRecordRegistry.getRecord(1);
      expect(record.status).to.equal(2); // Finalized
    });

    it("should track student record IDs accurately", async function () {
      await academicRecordRegistry
        .connect(faculty)
        .createRecord("STU-2026-001", "Sem-1", "QmCid1", sampleHash1);
      await academicRecordRegistry
        .connect(faculty)
        .createRecord("STU-2026-001", "Sem-2", "QmCid2", sampleHash2);

      const ids = await academicRecordRegistry.getStudentRecordIds("STU-2026-001");
      expect(ids.map((x) => Number(x))).to.deep.equal([1, 2]);
      expect(await academicRecordRegistry.totalRecords()).to.equal(2);
    });
  });

  describe("3. CredentialRegistry Issuance, Verification, Expiry & Revocation", function () {
    it("should allow university admin to issue a credential", async function () {
      await expect(
        credentialRegistry
          .connect(deployer)
          .issueCredential("CRED-001", "STU-2026-001", "B.Tech Degree", "QmDegreeCid1", sampleHash2, 0)
      ).to.emit(credentialRegistry, "CredentialIssued");

      const result = await credentialRegistry.verifyCredential("CRED-001");
      expect(result.studentId).to.equal("STU-2026-001");
      expect(result.credentialType).to.equal("B.Tech Degree");
      expect(result.ipfsCID).to.equal("QmDegreeCid1");
      expect(result.documentHash).to.equal(sampleHash2);
      expect(result.issuer).to.equal(deployer.address);
      expect(result.isValid).to.equal(true);
      expect(result.isExpired).to.equal(false);
    });

    it("should reject credential issuance by faculty, department, or student", async function () {
      await expect(
        credentialRegistry
          .connect(faculty)
          .issueCredential("CRED-FAC", "STU-2026-001", "Degree", "QmCid", sampleHash2, 0)
      ).to.be.revertedWithCustomError(credentialRegistry, "UnauthorizedAdmin");

      await expect(
        credentialRegistry
          .connect(student)
          .issueCredential("CRED-STU", "STU-2026-001", "Degree", "QmCid", sampleHash2, 0)
      ).to.be.revertedWithCustomError(credentialRegistry, "UnauthorizedAdmin");
    });

    it("should reject duplicate credentialId", async function () {
      await credentialRegistry
        .connect(deployer)
        .issueCredential("CRED-DUP", "STU-2026-001", "Degree", "QmCid1", sampleHash1, 0);

      await expect(
        credentialRegistry
          .connect(deployer)
          .issueCredential("CRED-DUP", "STU-2026-001", "Degree", "QmCid2", sampleHash2, 0)
      ).to.be.revertedWithCustomError(credentialRegistry, "DuplicateCredentialId");
    });

    it("should reject duplicate documentHash even with a different credentialId", async function () {
      await credentialRegistry
        .connect(deployer)
        .issueCredential("CRED-001", "STU-2026-001", "Degree", "QmCid1", sampleHash1, 0);

      await expect(
        credentialRegistry
          .connect(deployer)
          .issueCredential("CRED-002", "STU-2026-002", "Degree", "QmCid2", sampleHash1, 0)
      ).to.be.revertedWithCustomError(credentialRegistry, "DuplicateDocumentHash");
    });

    it("should verify matching document hash and detect tampered document hash", async function () {
      await credentialRegistry
        .connect(deployer)
        .issueCredential("CRED-HASH", "STU-2026-001", "Transcript", "QmCid1", sampleHash1, 0);

      const [matchTrue, validTrue] = await credentialRegistry["verifyDocumentHash(string,bytes32)"](
        "CRED-HASH",
        sampleHash1
      );
      expect(matchTrue).to.equal(true);
      expect(validTrue).to.equal(true);

      const [matchFalse, validStill] = await credentialRegistry["verifyDocumentHash(string,bytes32)"](
        "CRED-HASH",
        tamperedHash
      );
      expect(matchFalse).to.equal(false);
      expect(validStill).to.equal(true);

      const [knownHash, knownCredentialId] = await credentialRegistry[
        "verifyDocumentHash(bytes32)"
      ](sampleHash1);
      expect(knownHash).to.equal(true);
      expect(knownCredentialId).to.equal("CRED-HASH");

      const [unknownHash, unknownCredentialId] = await credentialRegistry[
        "verifyDocumentHash(bytes32)"
      ](tamperedHash);
      expect(unknownHash).to.equal(false);
      expect(unknownCredentialId).to.equal("");
    });

    it("should emit CredentialVerified when recording verification on-chain", async function () {
      await credentialRegistry
        .connect(deployer)
        .issueCredential("CRED-LOG", "STU-2026-001", "Degree", "QmCid1", sampleHash1, 0);

      await expect(credentialRegistry.connect(outsider).recordVerification("CRED-LOG"))
        .to.emit(credentialRegistry, "CredentialVerified");
    });

    it("should allow admin to revoke credential with reason and fail verification afterward", async function () {
      await credentialRegistry
        .connect(deployer)
        .issueCredential("CRED-REV", "STU-2026-001", "Degree", "QmCid1", sampleHash1, 0);

      await expect(
        credentialRegistry.connect(deployer).revokeCredential("CRED-REV", "Disciplinary action")
      ).to.emit(credentialRegistry, "CredentialRevoked");

      const result = await credentialRegistry.verifyCredential("CRED-REV");
      expect(result.isValid).to.equal(false);
      expect(await credentialRegistry.revocationReasons("CRED-REV")).to.equal("Disciplinary action");

      const [hashMatches, isCurrentlyValid] = await credentialRegistry[
        "verifyDocumentHash(string,bytes32)"
      ](
        "CRED-REV",
        sampleHash1
      );
      expect(hashMatches).to.equal(true);
      expect(isCurrentlyValid).to.equal(false);
    });

    it("should prevent non-admin from revoking and prevent double revocation", async function () {
      await credentialRegistry
        .connect(deployer)
        .issueCredential("CRED-REV2", "STU-2026-001", "Degree", "QmCid1", sampleHash1, 0);

      await expect(
        credentialRegistry.connect(faculty).revokeCredential("CRED-REV2", "Unauthorized attempt")
      ).to.be.revertedWithCustomError(credentialRegistry, "UnauthorizedAdmin");

      await credentialRegistry.connect(deployer).revokeCredential("CRED-REV2", "Duplicate issuance");

      await expect(
        credentialRegistry.connect(deployer).revokeCredential("CRED-REV2", "Second revoke")
      ).to.be.revertedWithCustomError(credentialRegistry, "CredentialAlreadyRevoked");
    });

    it("should handle credential expiry properly (valid before expiry, invalid after expiry)", async function () {
      const latest = await time.latest();
      const expiry = latest + 3600; // 1 hour from now

      await credentialRegistry
        .connect(deployer)
        .issueCredential("CRED-EXP", "STU-2026-001", "Provisional Cert", "QmCidExp", sampleHash2, expiry);

      let check = await credentialRegistry.verifyCredential("CRED-EXP");
      expect(check.isValid).to.equal(true);
      expect(check.isExpired).to.equal(false);

      // Advance blockchain time past expiry
      await time.increaseTo(expiry + 10);

      check = await credentialRegistry.verifyCredential("CRED-EXP");
      expect(check.isValid).to.equal(false);
      expect(check.isExpired).to.equal(true);

      const [hashMatches, isCurrentlyValid] = await credentialRegistry[
        "verifyDocumentHash(string,bytes32)"
      ](
        "CRED-EXP",
        sampleHash2
      );
      expect(hashMatches).to.equal(true);
      expect(isCurrentlyValid).to.equal(false);
    });

    it("should revert when issuing a credential with a past expiry date or verifying unknown ID", async function () {
      const latest = await time.latest();
      await expect(
        credentialRegistry
          .connect(deployer)
          .issueCredential("CRED-PAST", "STU-2026-001", "Cert", "QmCid", sampleHash1, latest - 10)
      ).to.be.revertedWithCustomError(credentialRegistry, "InvalidExpiryDate");

      await expect(
        credentialRegistry.verifyCredential("NON-EXISTENT-CRED")
      ).to.be.revertedWithCustomError(credentialRegistry, "CredentialNotFound");
    });
  });
});
