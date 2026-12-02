import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";

const endpoint = process.env.S3_ENDPOINT;
const client = new S3Client({ region: process.env.S3_REGION || "us-east-1", endpoint, forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false", credentials: process.env.S3_ACCESS_KEY ? { accessKeyId: process.env.S3_ACCESS_KEY, secretAccessKey: process.env.S3_SECRET_KEY || "" } : undefined });
const bucket = process.env.S3_BUCKET || "scrypt";
export async function putObject(key: string, body: Buffer | Uint8Array | string, contentType: string) {
  await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType, ServerSideEncryption: process.env.S3_ENDPOINT ? undefined : "AES256" }));
  return key;
}
export async function getObject(key: string) {
  const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!result.Body) throw new Error("Stored file has no content.");
  return Buffer.from(await result.Body.transformToByteArray());
}
