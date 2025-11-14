# TikTok Slideshow OCR

Extract text from TikTok slideshow images using AI and add text overlays automatically.

## Features

- Download images from TikTok slideshows
- Extract text from images using OpenRouter AI (vision models)
- Automatically add text overlays to images with stylized formatting
- Console output of extracted text
- Saves edited images with text overlays

## Prerequisites

- Node.js (v18 or higher recommended)
- OpenRouter API key

## Installation

1. Clone or download this project

2. Install dependencies:
```bash
npm install
```

3. Set up your OpenRouter API key:
   - Copy `.env.example` to `.env`
   - Get your API key from [OpenRouter](https://openrouter.ai/keys)
   - Add your key to `.env`:
   ```
   OPENROUTER_API_KEY=your_api_key_here
   ```

## Usage

Run the script with a TikTok slideshow URL:

```bash
node index.js <tiktok-url>
```

### Example

```bash
node index.js https://vm.tiktok.com/xxxxx
```

or

```bash
npm start https://vm.tiktok.com/xxxxx
```

## Output

The script will:
1. Download all images from the TikTok slideshow
2. Extract text from each image using AI
3. Print the extracted text to the console
4. Save edited images with text overlays to the `output/` folder

### Output Directory Structure

```
tiktok-automation/
├── output/
│   ├── image_1_with_text.jpg
│   ├── image_2_with_text.jpg
│   └── ...
```

## How It Works

1. **Download**: Uses `@tobyg74/tiktok-api-dl` to fetch slideshow images
2. **Extract Text**: Sends images to OpenRouter API (using Gemini Flash 1.5 vision model)
3. **Add Overlay**: Uses Sharp to composite extracted text onto images with styling

## Customization

### Change AI Model

Edit `index.js:96` to use a different vision model:

```javascript
model: "google/gemini-flash-1.5", // Change to another vision model
```

Popular OpenRouter vision models:
- `google/gemini-flash-1.5` (fast, cheap)
- `anthropic/claude-3.5-sonnet` (high quality)
- `openai/gpt-4o` (GPT-4 with vision)

See [OpenRouter Models](https://openrouter.ai/docs#models) for more options.

### Customize Text Overlay Style

Modify the `addTextOverlay()` function in `index.js:147-211` to change:
- Font size
- Colors
- Background opacity
- Text position
- Font family

## Troubleshooting

### "This TikTok URL does not contain a slideshow"
Only TikTok photo slideshows are supported. Regular videos are not supported.

### "OPENROUTER_API_KEY not found"
Make sure you've created a `.env` file with your API key.

### Rate limits
If you hit rate limits, consider:
- Using a cheaper model
- Adding delays between requests
- Upgrading your OpenRouter plan

## Future Enhancements

- Create videos from edited images with ffmpeg
- Batch processing multiple TikTok URLs
- Custom text styling options via CLI flags
- Support for different text positions
- Automatic translation of extracted text

## License

MIT
