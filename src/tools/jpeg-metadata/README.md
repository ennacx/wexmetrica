# JPEG Metadata Inspector

Inspect JPEG markers, Exif metadata, and MPF image entries. For supported JPEGs, prepare a cleaned copy without re-encoding the image.

## Open the tool

Open [JPEG Metadata Inspector](https://wexmetrica.com/jpeg-metadata/) or see the [site README](../../../README.md) for the tool list and offline setup.

## Inspect and clean

In **Other Exif tags**, long segment labels wrap within the details column. Details and value previews align at the top independently, so a long value does not spread out the detail rows.

Recognized Exif fields and GPS tag values separate the label, directory badge, and value. **APP1 (Exif) offset** gives the byte offset from the start of the JPEG to the containing Exif APP1 marker. Several fields can share the same offset. **TIFF value offset**, shown under **Other Exif tags**, is relative to the TIFF header within that segment.

Inspect follows the Exif Interoperability IFD pointer and shows the directory's tags under **Other Exif tags**. The **Issues** list in **JPEG structure** shows cleanup restrictions and Exif structure issues, including the TIFF-relative offset and byte length of affected ranges. If the Exif segment contains a MakerNote, its value range is shown alongside those details.

1. Choose a JPEG up to 32 MiB. An embedded preview may differ from the main image. **File details** shows the file name, size, format, and display dimensions with aspect ratio. Stored dimensions appear separately only when Orientation swaps width and height. **JPEG markers** shows marker names, byte offsets, lengths, and recognized payloads. **Inspect** shows Exif fields and their sources and the presence of a GPS directory. Expand **GPS tag values** to see the stored references and fractions.
2. Select a cleanup mode and choose **Prepare cleaned JPEG**.
3. Review the size, removed segment counts, retained metadata, and any orientation warning. Choose **Download** for a new `-cleaned.jpg` file. If no matching data is found, the tool reports no changes and offers no download.

Exif dates use the browser's locale while preserving the recorded date and time. Exposure time is shown in seconds for values of 0.5 s or longer and as a reciprocal for shorter exposures, such as `1/125 s`. The display uses up to two decimal places, and `≈` marks values rounded for display. Exposure compensation is shown in EV, and aperture is shown as an f-number such as `f/2.8`. Focal length and 35 mm equivalent focal length are shown as separate fields in millimeters when their tags are present.

Inspect groups available Exif fields by category and lists them in a fixed order across files. It shows exposure program and mode, metering, flash, white balance, and lens specifications when those tags are present. It translates recognized numeric codes and flash flags into labels. Orientation labels cover all eight standard values, including mirror and combined mirror-rotation orientations. Unknown codes remain visible as numbers.

Expand **Other Exif tags** for additional fields, including standard tag names where available, offsets, and subsecond timestamps. Each entry shows a monospace tag ID, the tag name where known, and a directory badge. TIFF type, element count, byte length, JPEG APP1 offset, and TIFF-relative value offset appear alongside the value on desktop and above it on narrow screens. Text and numeric values use a bounded preview. Opaque binary values such as MakerNote show up to 32 bytes in hexadecimal and printable ASCII.

**Remove metadata** deletes detected Exif APP1 segments (including embedded Exif thumbnails), standard and extended XMP APP1, recognized Photoshop/IPTC APP13, and COM comments. It retains ICC color profiles, Adobe APP14, and JFIF/JFXX, which may contain thumbnails. Removing an Orientation value other than 1 can change how the image appears.

**Remove location only** rebuilds a single supported Exif APP1 from its retained values and removes the GPS directory and its separately stored data. Typical supported retained tags include camera make/model, Orientation, dates, software, copyright, ISO, focal length, and exposure. Files containing unknown or unsupported Exif tags, MakerNote, extra directories, thumbnails, overlapping TIFF references or unexplained nonzero TIFF data are refused. XMP, IPTC, ICC, comments and other potentially opaque metadata also cause this mode to refuse output. Selecting **Remove metadata** is a separate choice.

## MPF images

On narrow screens, MPF images are shown as a list with labeled values for each image. On wider screens, a table makes it easier to compare images.

The preview tries available Exif and MPF thumbnails in order of encoded byte size, starting with the smallest. It tries the next candidate if a thumbnail fails to decode and falls back to the original JPEG if none works. The browser applies each thumbnail's own valid Exif Orientation. If it has none, the preview uses the enclosing IFD1 Orientation for Exif thumbnails when available, then the first valid main-image Orientation. This fallback assumes the thumbnail shares the orientation of the enclosing image and affects only the preview.

For files with a readable MP Index, **JPEG structure** shows up to 100 indexed images with their type, size, dependencies, and offsets. **MP offset** is the stored value, relative to the MP header for additional images. **File offset** is measured from the start of the file. The first image starts at file offset 0. **Issues** reports unreadable indexes and points to entries with range or dependency problems. JPEG range checks inspect SOI and EOI markers at the declared boundaries without decoding the additional images. MPF files can be inspected with cleanup disabled.

## Compatibility and privacy

Display dimensions use the first valid main-image Exif Orientation (1–8), defaulting to Normal when no valid value is available. Orientations 5–8 swap width and height; reflection alone does not change dimensions. Ratios within 1% of a known ratio use that label, with `≈` for an approximation. Other ratios use the exact reduced dimensions. Conflicting or incorrect metadata can still produce an unexpected orientation; the tool does not infer the intended direction from image content.

- Cleanup supports single-frame, 8-bit baseline and progressive JPEGs, including multiple scans. MPF/MPO, APP11/JUMBF, unknown APP payloads, unsupported coding markers, and bytes after EOI prevent cleanup. Some unusual JPEGs can be inspected with cleanup disabled. PNG, WebP, HEIC, RAW, and other formats are outside scope.
- Exif inspection follows IFD0, Exif SubIFD, Interoperability IFD, GPS IFD and the first thumbnail directory in either byte order. TIFF type 13 (IFD) values are displayed as unsigned offsets. XMP, IPTC, ICC and MakerNote contents are opaque to the viewer. JPEG validation covers marker boundaries and selected headers. It does not decode pixel data or validate every compression table.
- The tool checks the rewritten marker structure and compares compressed scans byte for byte. Location-only cleanup also checks the retained Exif types, counts, and value bytes. Metadata cleanup cannot guarantee anonymity. Image content and retained metadata may disclose personal information.
- Files and results are processed in memory without uploads or browser storage. The input file stays intact. After the PWA cache is ready, the tool works offline. Reading and cleanup may temporarily hold several copies of the file in memory.
- If the tool reports an invalid structure or unsupported file, select another JPEG or use software that supports the detected structure.

## Roadmap

Future work includes inspecting and downloading embedded images individually, including gain maps stored as JPEG images, and exporting a cleaned primary image from supported MPF files while preserving Orientation. Editing a limited set of Exif tags remains a separate consideration.
