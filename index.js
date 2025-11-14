import Tiktok from "@tobyg74/tiktok-api-dl";
import axios from "axios";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const TEMP_DIR = path.join(__dirname, "temp");

/**
 * Download TikTok slideshow images
 */
async function downloadTikTokSlideshow(url) {
  console.log("🔍 Fetching TikTok slideshow...");

  try {
    const result = await Tiktok.Downloader(url, {
      version: "v3" // v3 is usually the most stable
    });

    if (result.status !== "success") {
      throw new Error(`Failed to fetch TikTok content: ${result.message}`);
    }

    // Check if it's a slideshow (image post)
    if (!result.result.images || result.result.images.length === 0) {
      throw new Error("This TikTok URL does not contain a slideshow. Only slideshows are supported.");
    }

    console.log(`✅ Found ${result.result.images.length} images in slideshow`);
    return result.result;
  } catch (error) {
    throw new Error(`Error downloading TikTok content: ${error.message}`);
  }
}

/**
 * Download an image from URL
 */
async function downloadImage(imageUrl, outputPath) {
  try {
    const response = await axios.get(imageUrl, {
      responseType: "arraybuffer"
    });
    await fs.writeFile(outputPath, response.data);
    return outputPath;
  } catch (error) {
    throw new Error(`Error downloading image: ${error.message}`);
  }
}

/**
 * Extract text from image using OpenRouter API
 */
async function extractTextFromImage(imagePath) {
  try {
    // Read image and convert to base64
    const imageBuffer = await fs.readFile(imagePath);
    const base64Image = imageBuffer.toString("base64");
    const mimeType = imagePath.endsWith(".png") ? "image/png" : "image/jpeg";

    const response = await axios.post(
      OPENROUTER_API_URL,
      {
        model: "google/gemini-2.5-flash-preview-09-2025", // Fast and cheap vision model
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Analyze this image and extract the following information in JSON format:

1. A search query for how to find the image (without text)on pinterest, ignore the actual text. Usually includes aesthetic ("study aesthetic", "mirror selfie aesthetic", "new york city", "porsche aesthetic", etc.)
2. The title text (if present) - this is usually the largest, most prominent text
3. The body text separated into individual bullet points or sections

Important formatting rules:
- If a body text bullet point or section spans multiple lines, combine it into a single continuous string without line breaks
- Each distinct bullet point or section should be a separate string in the body array
- Return ONLY valid JSON, no additional text or markdown formatting
- For image_description, I want to be able to find the image without text. Ignore all the foreground text in the image when generating the search query. Be broad and genral, not too specific. Max 4 words. If the image has a girl or guy in it, you must include 'girl' or 'guy' in the search query.

Required JSON structure:
{
  "image_description": "A search query for how to find the image without text on pinterest",
  "title": "The main title text, or empty string if no title",
  "body": [
    "First bullet point or section as a single string",
    "Second bullet point or section as a single string"
  ]
}

If there is no text in the image, return:
{
  "image_description": "A search query for how to find the image on pinterest",
  "title": "",
  "body": []
}`
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType};base64,${base64Image}`
                }
              }
            ]
          }
        ]
      },
      {
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          "Content-Type": "application/json"
        }
      }
    );

    return response.data.choices[0].message.content.trim();
  } catch (error) {
    // Log detailed error information
    console.error("\n🚨 API Error Details:");
    console.error("Status:", error.response?.status);
    console.error("Status Text:", error.response?.statusText);
    console.error("Error Data:", JSON.stringify(error.response?.data, null, 2));
    throw new Error(`Error extracting text: ${error.message}`);
  }
}

/**
 * Main function
 */
async function main() {
  const tiktokUrl = process.argv[2];

  if (!tiktokUrl) {
    console.error("❌ Error: Please provide a TikTok URL");
    console.log("\nUsage: node index.js <tiktok-url>");
    console.log("Example: node index.js https://vm.tiktok.com/xxxxx");
    process.exit(1);
  }

  if (!OPENROUTER_API_KEY) {
    console.error("❌ Error: OPENROUTER_API_KEY not found in .env file");
    process.exit(1);
  }

  try {
    // Create temp directory
    await fs.mkdir(TEMP_DIR, { recursive: true });

    // Step 1: Download slideshow
    const slideshow = await downloadTikTokSlideshow(tiktokUrl);

    // Step 2: Process each image concurrently
    console.log("\n📥 Downloading and extracting text from images...\n");
    console.log(`Processing ${slideshow.images.length} images concurrently...\n`);

    const processImage = async (imageUrl, index) => {
      const tempImagePath = path.join(TEMP_DIR, `image_${index + 1}.jpg`);

      try {
        await downloadImage(imageUrl, tempImagePath);
        const extractedText = await extractTextFromImage(tempImagePath);

        // Remove markdown code blocks if present
        let cleanedText = extractedText.trim();
        if (cleanedText.startsWith("```json")) {
          cleanedText = cleanedText.replace(/^```json\s*\n/, "").replace(/\n```\s*$/, "");
        } else if (cleanedText.startsWith("```")) {
          cleanedText = cleanedText.replace(/^```\s*\n/, "").replace(/\n```\s*$/, "");
        }

        const data = JSON.parse(cleanedText);
        console.log(`✅ [Image ${index + 1}/${slideshow.images.length}] Processed successfully`);
        return { success: true, data, index };
      } catch (e) {
        console.error(`⚠️  [Image ${index + 1}/${slideshow.images.length}] Failed: ${e.message}`);
        return { success: false, index };
      }
    };

    // Process all images concurrently
    const promises = slideshow.images.map((imageUrl, index) =>
      processImage(imageUrl, index)
    );

    const processedResults = await Promise.all(promises);

    // Sort by index and extract successful results
    const results = processedResults
      .filter(result => result.success)
      .sort((a, b) => a.index - b.index)
      .map(result => result.data);

    // Clean up temp files
    console.log("\n🧹 Cleaning up temporary files...");
    await fs.rm(TEMP_DIR, { recursive: true });

    // Output final JSON array
    console.log("\n" + "=".repeat(60));
    console.log("📄 FINAL OUTPUT (JSON Array):");
    console.log("=".repeat(60) + "\n");
    console.log(JSON.stringify(results, null, 2));
    console.log("\n" + "=".repeat(60));
    console.log("✨ Done!");

  } catch (error) {
    console.error(`\n❌ Error: ${error.message}`);
    process.exit(1);
  }
}

// Run the script
main();
