import { ethers } from "ethers";
import credentialRegistryAbi from "../abi/CredentialRegistry.json";
import academicRecordRegistryAbi from "../abi/AcademicRecordRegistry.json";

function getContract(address, abi, runner, name) {
  if (!address || !ethers.isAddress(address)) {
    throw new Error(`${name} address is missing or invalid. Configure the VITE contract address.`);
  }
  return new ethers.Contract(address, abi, runner);
}

export function getCredentialRegistryContract(runner) {
  return getContract(
    import.meta.env.VITE_CREDENTIAL_CONTRACT_ADDRESS,
    credentialRegistryAbi,
    runner,
    "CredentialRegistry"
  );
}

export function getAcademicRecordRegistryContract(runner) {
  return getContract(
    import.meta.env.VITE_RECORD_CONTRACT_ADDRESS,
    academicRecordRegistryAbi,
    runner,
    "AcademicRecordRegistry"
  );
}
