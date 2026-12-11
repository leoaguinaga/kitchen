import "server-only";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { requireR2Env } from "@/shared/env";

let cachedS3: S3Client | undefined;

function getR2Client(): { client: S3Client; bucket: string } {
  const r2 = requireR2Env();
  if (!cachedS3) {
    cachedS3 = new S3Client({
      region: "auto",
      endpoint: `https://${r2.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: r2.R2_ACCESS_KEY_ID,
        secretAccessKey: r2.R2_SECRET_ACCESS_KEY,
      },
      // Evita que @aws-sdk/client-s3 >= 3.729 inyecte x-amz-checksum-crc32 en URLs firmadas para el navegador.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return { client: cachedS3, bucket: r2.R2_BUCKET };
}

export async function crearUrlFirmadaSubidaR2(params: {
  readonly key: string;
  readonly contentType: string;
  readonly contentLength: number;
  readonly expiraSegundos?: number;
}): Promise<{ readonly url: string; readonly expiraEn: Date }> {
  const { client, bucket } = getR2Client();
  const expiraSegundos = params.expiraSegundos ?? 300;
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: params.key,
    ContentType: params.contentType,
    ContentLength: params.contentLength,
  });

  const url = await getSignedUrl(client, command, {
    expiresIn: expiraSegundos,
  });
  return {
    url,
    expiraEn: new Date(Date.now() + expiraSegundos * 1000),
  };
}

export async function crearUrlFirmadaLecturaR2(params: {
  readonly key: string;
  readonly expiraSegundos?: number;
}): Promise<string> {
  const { client, bucket } = getR2Client();
  const expiraSegundos = params.expiraSegundos ?? 900;
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: params.key,
  });

  return getSignedUrl(client, command, { expiresIn: expiraSegundos });
}

export async function subirBufferR2(params: {
  readonly key: string;
  readonly body: Buffer | Uint8Array;
  readonly contentType: string;
}): Promise<void> {
  const { client, bucket } = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    }),
  );
}
