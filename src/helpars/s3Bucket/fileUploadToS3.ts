import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import fs from "fs";
import multer from "multer";
import path from "path";
import config from "../../config";
import { fileFilter } from "../file/fileFilter";

// Initialize S3 client for Toronto region (tor1)
export const s3Client = new S3Client({
  region: config.aws.region as string, // tor1
  endpoint: "https://tor1.digitaloceanspaces.com", // <- changed from nyc3
  credentials: {
    accessKeyId: config.aws.accessKeyId as string,
    secretAccessKey: config.aws.secretAccessKey as string,
  },
});

/**
 * Multipart Upload Handler (For Very Large Files)
 */
export const fileUploadToS3 = async (
  title: string,
  folder: string,
  originalName: string,
  mimeType: string,
  filePath: string,
): Promise<string> => {
  const bucketName = config.aws.bucketName;
  if (!bucketName)
    throw new Error("S3 bucket name is not defined in the configuration.");

  const fileName = `${folder}/${title}_${originalName}`;
  const fileStream = fs.createReadStream(filePath);

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: fileName,
    Body: fileStream,
    ContentType: mimeType,
    ACL: "public-read",
  });

  try {
    await s3Client.send(command);
    return `https://${bucketName}.tor1.digitaloceanspaces.com/${fileName}`; // <- tor1 URL
  } catch (error) {
    console.error("S3 Multipart Upload Error:", error);
    throw new Error("Failed to upload large file to S3");
  } finally {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath); // Remove temporary file safely
  }
};

/**
 * Multer configuration for disk storage
 */
export const s3Uploader = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const uploadPath = path.join(__dirname, "../../../uploads");
      if (!fs.existsSync(uploadPath))
        fs.mkdirSync(uploadPath, { recursive: true });
      cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${file.originalname}`;
      cb(null, uniqueSuffix);
    },
  }),
  fileFilter: fileFilter,
  limits: {
    fileSize: 1 * 1024 * 1024 * 1024, // 1GB max
  },
});
