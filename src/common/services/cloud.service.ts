import {
  CompleteMultipartUploadCommandOutput,
  DeleteObjectCommand,
  DeleteObjectCommandOutput,
  DeleteObjectsCommand,
  DeleteObjectsCommandOutput,
  GetObjectCommand,
  GetObjectCommandOutput,
  ListObjectsV2Command,
  ListObjectsV2CommandOutput,
  ObjectCannedACL,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import {
  APPLICATION_NAME,
  AWS_ACCESS_KEY_ID,
  AWS_BUCKET_NAME,
  AWS_REGION,
  AWS_SECRET_ACCESS_KEY,
  AWS_SIGNED_URL_EXPIRES_IN,
} from "../../config";
import { randomUUID } from "node:crypto";
import { BadRequestException } from "../exception";
import { FileType } from "../types";
import { Progress, Upload } from "@aws-sdk/lib-storage";
import { AnyKeys } from "mongoose";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export class CloudService {
  private readonly cloudClient: S3Client;
  constructor() {
    this.cloudClient = new S3Client({
      region: AWS_REGION,
      credentials: {
        accessKeyId: AWS_ACCESS_KEY_ID,
        secretAccessKey: AWS_SECRET_ACCESS_KEY,
      },
    });
  }

  private generateKey({
    path = "general",
    file,
  }: {
    path?: string;
    file: FileType | { originalname: string };
  }): string {
    return `${APPLICATION_NAME}/${path}/${randomUUID()}_${file.originalname}`;
  }

  async createPresignedUploadAssetLink({
    Bucket = AWS_BUCKET_NAME,
    path = "general",
    ContentType,
    Originalname,
    expiresIn = AWS_SIGNED_URL_EXPIRES_IN,
  }: {
    Bucket?: string;
    path?: string;
    ContentType: string;
    Originalname: string;
    expiresIn?: number;
  }): Promise<{ url: string; Key: string }> {
    const command = new PutObjectCommand({
      Bucket,
      Key: this.generateKey({ path, file: { originalname: Originalname } }),
      ContentType,
    });

    if (!command.input.Key) {
      throw new BadRequestException("Fail to upload this asset");
    }

    const url = await getSignedUrl(this.cloudClient, command, { expiresIn });
    return { url, Key: command.input.Key };
  }

  async uploadAsset({
    Bucket = AWS_BUCKET_NAME,
    ACL = ObjectCannedACL.private,
    file,
    path = "general",
  }: {
    Bucket?: string;
    ACL?: ObjectCannedACL;
    file: FileType;
    path?: string;
  }): Promise<string> {
    const command = new PutObjectCommand({
      Bucket,
      Key: this.generateKey({ path, file }),
      ACL,
      Body: file.buffer,
      ContentType: file.mimetype,
    });

    if (!command.input.Key) {
      throw new BadRequestException("Fail to upload this asset");
    }

    await this.cloudClient.send(command);
    return command.input.Key;
  }

  async uploadLargeAsset({
    Bucket = AWS_BUCKET_NAME,
    ACL = ObjectCannedACL.private,
    file,
    path = "general",
    partSizeMB = 5,
  }: {
    Bucket?: string;
    ACL?: ObjectCannedACL;
    file: FileType;
    path?: string;
    partSizeMB?: number;
  }): Promise<CompleteMultipartUploadCommandOutput> {
    const upload = new Upload({
      client: this.cloudClient,
      params: {
        Bucket,
        Key: this.generateKey({ path, file }),
        ACL,
        Body: file.buffer,
        ContentType: file.mimetype,
      },
      partSize: partSizeMB * 1024 * 1024,
    });

    upload.on("httpUploadProgress", (progress: Progress) => {
      console.log(
        `File upload is ${((progress.loaded as number) / (progress.total as number)) * 100}%`,
      );
    });

    return await upload.done();
  }

  async uploadAssets({
    Bucket = AWS_BUCKET_NAME,
    ACL = ObjectCannedACL.private,
    files,
    path = "general",
  }: {
    Bucket?: string;
    ACL?: ObjectCannedACL;
    files: FileType[];
    path?: string;
  }): Promise<string[]> {
    return await Promise.all(
      files.map((file) => this.uploadAsset({ Bucket, ACL, file, path })),
    );
  }

  async uploadLargeAssets({
    Bucket = AWS_BUCKET_NAME,
    ACL = ObjectCannedACL.private,
    files,
    path = "general",
    partSizeMB = 5,
  }: {
    Bucket?: string;
    ACL?: ObjectCannedACL;
    files: FileType[];
    path?: string;
    partSizeMB?: number;
  }): Promise<string[]> {
    const result = await Promise.all(
      files.map((file) =>
        this.uploadLargeAsset({ Bucket, ACL, file, path, partSizeMB }),
      ),
    );
    return result.map((ele) => ele.Key) as string[];
  }

  async createPresignedFetchAssetLink({
    Bucket = AWS_BUCKET_NAME,
    Key,
    expiresIn = AWS_SIGNED_URL_EXPIRES_IN,
    download = "false",
    filename,
  }: {
    Bucket?: string;
    Key: string;
    expiresIn?: number;
    download?: "true" | "false";
    filename?: string;
  }): Promise<string> {
    const command = new GetObjectCommand({
      Bucket,
      Key,
      ResponseContentDisposition:
        download === "true" ? `attachment; filename="${filename}"` : undefined,
    });

    return await getSignedUrl(this.cloudClient, command, { expiresIn });
  }

  async getAsset({
    Bucket = AWS_BUCKET_NAME,
    Key,
  }: {
    Bucket?: string;
    Key: string;
  }): Promise<GetObjectCommandOutput> {
    const command = new GetObjectCommand({
      Bucket,
      Key,
    });

    return await this.cloudClient.send(command);
  }

  async deleteAsset({
    Bucket = AWS_BUCKET_NAME,
    Key,
  }: {
    Bucket?: string;
    Key: string;
  }): Promise<DeleteObjectCommandOutput> {
    const command = new DeleteObjectCommand({
      Bucket,
      Key,
    });

    return await this.cloudClient.send(command);
  }

  async deleteAssets({
    Bucket = AWS_BUCKET_NAME,
    Keys,
  }: {
    Bucket?: string;
    Keys: string[];
  }): Promise<DeleteObjectsCommandOutput> {
    const command = new DeleteObjectsCommand({
      Bucket,
      Delete: {
        Objects: Keys.map((Key) => {
          return { Key };
        }),
      },
    });

    return await this.cloudClient.send(command);
  }

  async listFolderDirs({
    Bucket = AWS_BUCKET_NAME,
    Prefix,
  }: {
    Bucket?: string;
    Prefix: string;
  }): Promise<ListObjectsV2CommandOutput> {
    const command = new ListObjectsV2Command({
      Bucket,
      Prefix: `${APPLICATION_NAME}/${Prefix}`,
    });

    return await this.cloudClient.send(command);
  }

  async deleteFolderByPrefix({
    Bucket = AWS_BUCKET_NAME,
    Prefix,
  }: {
    Bucket?: string;
    Prefix: string;
  }): Promise<DeleteObjectsCommandOutput> {
    const { Contents = [] } = await this.listFolderDirs({ Bucket, Prefix });
    const Keys = Contents.map((ele) => ele.Key as string);
    return await this.deleteAssets({ Bucket, Keys });
  }
}

export default new CloudService();
