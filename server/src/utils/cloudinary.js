import { v2 as cloudinary } from "cloudinary";

export function cloudinaryConfigured() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true
  });
}

function uploadImage(buffer, folder, publicId) {
  configureCloudinary();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder, public_id: publicId, resource_type: "image", overwrite: false },
      (error, result) => error ? reject(error) : resolve(result));
    stream.end(buffer);
  });
}

export function uploadShopImage(buffer, shopId) {
  return uploadImage(buffer, "garment-management/shops", `${shopId}-${Date.now()}`);
}

export function uploadProductImage(buffer, shopId) {
  return uploadImage(buffer, "garment-management/products", `${shopId}-${Date.now()}`);
}

export function deleteShopImage(publicId) {
  configureCloudinary();
  return cloudinary.uploader.destroy(publicId, { resource_type: "image" });
}

export const deleteProductImage = deleteShopImage;
