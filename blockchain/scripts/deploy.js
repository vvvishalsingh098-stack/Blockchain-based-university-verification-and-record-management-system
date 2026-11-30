const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [deployer, faculty, department, student] = await hre.ethers.getSigners();
  const network = await hre.ethers.provider.getNetwork();

  console.log("Deploying contracts with account:", deployer.address);
  console.log("Network:", hre.network.name, "Chain ID:", network.chainId.toString());

  // 1. Deploy UniversityRegistry
  const UniversityRegistry = await hre.ethers.getContractFactory("UniversityRegistry");
  const universityRegistry = await UniversityRegistry.deploy();
  await universityRegistry.waitForDeployment();
  const universityAddress = await universityRegistry.getAddress();
  console.log("UniversityRegistry deployed to:", universityAddress);

  await universityRegistry.registerFaculty(faculty.address, "TEST");
  await universityRegistry.registerDepartment(department.address, "TEST");
  await universityRegistry.registerStudent(student.address, "STU-TEST-001");
  const [facultyRole, departmentRole, studentRole] = await Promise.all([
    universityRegistry.FACULTY_ROLE(),
    universityRegistry.DEPARTMENT_ROLE(),
    universityRegistry.STUDENT_ROLE(),
  ]);
  const [facultyGranted, departmentGranted, studentGranted] = await Promise.all([
    universityRegistry.hasRole(facultyRole, faculty.address),
    universityRegistry.hasRole(departmentRole, department.address),
    universityRegistry.hasRole(studentRole, student.address),
  ]);
  console.log(`Test faculty role granted: ${facultyGranted} (${faculty.address})`);
  console.log(`Test department role granted: ${departmentGranted} (${department.address})`);
  console.log(`Test student role granted: ${studentGranted} (${student.address})`);

  // 2. Deploy AcademicRecordRegistry
  const AcademicRecordRegistry = await hre.ethers.getContractFactory("AcademicRecordRegistry");
  const academicRecordRegistry = await AcademicRecordRegistry.deploy(universityAddress);
  await academicRecordRegistry.waitForDeployment();
  const recordAddress = await academicRecordRegistry.getAddress();
  console.log("AcademicRecordRegistry deployed to:", recordAddress);

  // 3. Deploy CredentialRegistry
  const CredentialRegistry = await hre.ethers.getContractFactory("CredentialRegistry");
  const credentialRegistry = await CredentialRegistry.deploy(universityAddress);
  await credentialRegistry.waitForDeployment();
  const credentialAddress = await credentialRegistry.getAddress();
  console.log("CredentialRegistry deployed to:", credentialAddress);

  // Save deployed addresses for local backend/frontend reference
  const deploymentInfo = {
    network: hre.network.name,
    chainId: Number(network.chainId),
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
    contracts: {
      UniversityRegistry: universityAddress,
      AcademicRecordRegistry: recordAddress,
      CredentialRegistry: credentialAddress,
    },
  };

  const outPath = path.join(__dirname, "..", "deployments.json");
  fs.writeFileSync(outPath, JSON.stringify(deploymentInfo, null, 2));
  console.log("Deployment addresses saved to:", outPath);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
