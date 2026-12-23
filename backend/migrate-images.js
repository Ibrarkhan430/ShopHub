// backend/migrate-images.js
const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const Product = require('./models/Product');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const migrateImages = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB connected');

    const products = await Product.find({});
    console.log(`📦 Found ${products.length} products`);

    for (const product of products) {
      if (!product.image) continue;

      // Check if already Cloudinary URL
      if (product.image.includes('res.cloudinary.com')) {
        console.log(`⏭️ Skipping ${product.name} (already Cloudinary)`);
        continue;
      }

      // Extract filename from local path
      const filename = product.image.split('/uploads/')[1];
      if (!filename) {
        console.log(`⚠️ Invalid image path for ${product.name}: ${product.image}`);
        continue;
      }

      const filePath = path.join(__dirname, 'uploads', filename);

      if (!fs.existsSync(filePath)) {
        console.log(`❌ File not found: ${filePath}`);
        continue;
      }

      try {
        // Upload to Cloudinary
        const result = await cloudinary.uploader.upload(filePath, {
          folder: 'shophop/products',
          public_id: filename.split('.')[0],
        });

        // Update product with Cloudinary URL
        product.image = result.secure_url;
        await product.save();

        console.log(`✅ Migrated: ${product.name} → ${result.secure_url}`);
      } catch (uploadError) {
        console.error(`❌ Failed to upload ${product.name}:`, uploadError.message);
      }
    }

    console.log('✅ Migration complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration error:', error);
    process.exit(1);
  }
};

migrateImages();