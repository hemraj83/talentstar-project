import "server-only"

import ffmpeg from "fluent-ffmpeg"
import ffmpegStatic from "ffmpeg-static"

if (typeof ffmpegStatic === "string" && ffmpegStatic.length > 0) {
  ffmpeg.setFfmpegPath(ffmpegStatic)
}

/**
 * Extract a single PNG frame from a video file (server-side only).
 * Resolves `publicUrlPath` on success, `null` on failure (upload flow continues).
 *
 * @param publicUrlPath — Web path served from `public/` (e.g. `/uploads/thumbnails/id.png`).
 */
export async function generateThumbnail(
  videoPath: string,
  outputFolder: string,
  fileName: string,
  publicUrlPath: string,
): Promise<string | null> {
  if (!ffmpegStatic) {
    console.warn("[generateThumbnail] ffmpeg-static binary unavailable on this platform")
    return null
  }

  return new Promise((resolve) => {
    ffmpeg(videoPath)
      .on("end", () => {
        resolve(publicUrlPath)
      })
      .on("error", (err: Error) => {
        console.error("[generateThumbnail]", err.message)
        resolve(null)
      })
      .screenshots({
        timestamps: ["2"],
        filename: `${fileName}.png`,
        folder: outputFolder,
        size: "640x360",
      })
  })
}
