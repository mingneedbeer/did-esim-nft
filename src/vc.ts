// Verifiable Credential (W3C VC Data Model) utilities

export interface VerifiableCredential {
  "@context": string[];
  type: string[];
  issuer: string;
  issuanceDate: string;
  expirationDate: string;
  credentialSubject: {
    id: string;
    [key: string]: unknown;
  };
  credentialSchema?: {
    id: string;
    type: string;
  };
  proof?: {
    type: string;
    created: string;
    verificationMethod: string;
    proofPurpose: string;
    proofValue: string;
  };
}

export interface ESimVC extends VerifiableCredential {
  credentialSubject: {
    id: string;
    iccid: string;
    imsi: string;
    carrier: string;
    mcc: string;
    mnc: string;
    smartAccountAddress: string;
    nftTokenId: string;
  };
}

/**
 * Issue an eSIM Verifiable Credential.
 */
export function issueESimVC(params: {
  issuerDID: string;
  subjectDID: string;
  smartAccountAddress: string;
  nftTokenId: string;
  iccid: string;
  imsi: string;
  carrier: string;
  mcc: string;
  mnc: string;
  expiresAt: string;
}): ESimVC {
  const vc: ESimVC = {
    "@context": [
      "https://www.w3.org/2018/credentials/v1",
      "https://www.w3.org/2018/credentials/examples/v1",
      "https://w3id.org/citizenship/v1",
    ],
    type: ["VerifiableCredential", "ESimCredential"],
    issuer: params.issuerDID,
    issuanceDate: new Date().toISOString(),
    expirationDate: params.expiresAt,
    credentialSubject: {
      id: params.subjectDID,
      iccid: params.iccid,
      imsi: params.imsi,
      carrier: params.carrier,
      mcc: params.mcc,
      mnc: params.mnc,
      smartAccountAddress: params.smartAccountAddress,
      nftTokenId: params.nftTokenId,
    },
    credentialSchema: {
      id: "https://example.com/schemas/esim-vc-v1.json",
      type: "JsonSchemaValidator2018",
    },
  };

  // Simulate proof (in production, use ld-signatures or JWT)
  vc.proof = {
    type: "EcdsaSecp256k1Signature2019",
    created: new Date().toISOString(),
    verificationMethod: `${params.issuerDID}#key-1`,
    proofPurpose: "assertionMethod",
    proofValue: `z${Buffer.from(JSON.stringify(vc), "utf-8").toString("base64").slice(0, 64)}...`,
  };

  return vc;
}
