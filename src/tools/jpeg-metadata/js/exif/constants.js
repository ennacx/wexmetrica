/**
 * TIFFとExifのディレクトリ名、型、タグID、列挙値。
 *
 * @see https://www.cipa.jp/std/documents/j/DC-X008-2019-J.pdf
 */

export const IFD = Object.freeze({
    PRIMARY:          'IFD0',
    EXIF:             'Exif SubIFD',
    INTEROPERABILITY: 'Interoperability IFD',
    GPS:              'GPS IFD',
    THUMBNAIL:        'IFD1'
});

export const EXIF_IMAGE_TAG = Object.freeze({
    Compression:                 0x0103,
    ImageDescription:            0x010e,
    Make:                        0x010f,
    Model:                       0x0110,
    Orientation:                 0x0112,
    XResolution:                 0x011a,
    YResolution:                 0x011b,
    ResolutionUnit:              0x0128,
    Software:                    0x0131,
    DateTime:                    0x0132,
    Artist:                      0x013b,
    SubIFDs:                     0x014a,
    JPEGInterchangeFormat:       0x0201,
    JPEGInterchangeFormatLength: 0x0202,
    Copyright:                   0x8298,
    ExifIFDPointer:              0x8769,
    GPSInfoIFDPointer:           0x8825
});

export const EXIF_TAG = Object.freeze({
    ExposureTime:               0x829a,
    FNumber:                    0x829d,
    ExposureProgram:            0x8822,
    PhotographicSensitivity:    0x8827,
    SensitivityType:            0x8830,
    RecommendedExposureIndex:   0x8832,
    ISOSpeed:                   0x8833,
    ExifVersion:                0x9000,
    DateTimeOriginal:           0x9003,
    DateTimeDigitized:          0x9004,
    OffsetTime:                 0x9010,
    OffsetTimeOriginal:         0x9011,
    OffsetTimeDigitized:        0x9012,
    ShutterSpeedValue:          0x9201,
    ApertureValue:              0x9202,
    BrightnessValue:            0x9203,
    ExposureBiasValue:          0x9204,
    MaxApertureValue:           0x9205,
    MeteringMode:               0x9207,
    LightSource:                0x9208,
    Flash:                      0x9209,
    FocalLength:                0x920a,
    MakerNote:                  0x927c,
    SubSecTime:                 0x9290,
    SubSecTimeOriginal:         0x9291,
    SubSecTimeDigitized:        0x9292,
    FlashpixVersion:            0xa000,
    ColorSpace:                 0xa001,
    PixelXDimension:            0xa002,
    PixelYDimension:            0xa003,
    InteroperabilityIFDPointer: 0xa005,
    FocalPlaneXResolution:      0xa20e,
    FocalPlaneYResolution:      0xa20f,
    FocalPlaneResolutionUnit:   0xa210,
    FileSource:                 0xa300,
    SceneType:                  0xa301,
    CustomRendered:             0xa401,
    ExposureMode:               0xa402,
    WhiteBalance:               0xa403,
    DigitalZoomRatio:           0xa404,
    FocalLengthIn35mmFilm:      0xa405,
    SceneCaptureType:           0xa406,
    Contrast:                   0xa408,
    Saturation:                 0xa409,
    Sharpness:                  0xa40a,
    LensSpecification:          0xa432,
    LensMake:                   0xa433,
    LensModel:                  0xa434
});

/** Inspectの主要項目の表示順。各項目は [IFD名, タグID]。 */
export const INSPECT_ORDER = Object.freeze([
    [IFD.PRIMARY, EXIF_IMAGE_TAG.Make],
    [IFD.PRIMARY, EXIF_IMAGE_TAG.Model],
    [IFD.EXIF, EXIF_TAG.LensModel],
    [IFD.EXIF, EXIF_TAG.LensSpecification],
    [IFD.EXIF, EXIF_TAG.FocalLength],
    [IFD.EXIF, EXIF_TAG.FocalLengthIn35mmFilm],
    [IFD.EXIF, EXIF_TAG.ExposureProgram],
    [IFD.EXIF, EXIF_TAG.ExposureTime],
    [IFD.EXIF, EXIF_TAG.FNumber],
    [IFD.EXIF, EXIF_TAG.PhotographicSensitivity],
    [IFD.EXIF, EXIF_TAG.ISOSpeed],
    [IFD.EXIF, EXIF_TAG.MeteringMode],
    [IFD.EXIF, EXIF_TAG.ExposureMode],
    [IFD.EXIF, EXIF_TAG.ExposureBiasValue],
    [IFD.EXIF, EXIF_TAG.WhiteBalance],
    [IFD.EXIF, EXIF_TAG.Flash],
    [IFD.PRIMARY, EXIF_IMAGE_TAG.Orientation],
    [IFD.PRIMARY, EXIF_IMAGE_TAG.Software],
    [IFD.PRIMARY, EXIF_IMAGE_TAG.DateTime],
    [IFD.EXIF, EXIF_TAG.DateTimeOriginal],
    [IFD.EXIF, EXIF_TAG.DateTimeDigitized],
    [IFD.PRIMARY, EXIF_IMAGE_TAG.Artist],
    [IFD.PRIMARY, EXIF_IMAGE_TAG.Copyright],
]);

export const ORIENTATION_TAG = Object.freeze({
    NORMAL:          1,
    FLIP_HORIZONTAL: 2,
    ROTATE_180:      3,
    FLIP_VERTICAL:   4,
    TRANSPOSE:       5,
    ROTATE_90_CW:    6,
    TRANSVERSE:      7,
    ROTATE_270_CW:   8,
});

export const GPS_TAG = Object.freeze({
    LatitudeRef:  1,
    Latitude:     2,
    LongitudeRef: 3,
    Longitude:    4,
    AltitudeRef:  5,
    Altitude:     6,
});

export const INTEROPERABILITY_TAG = Object.freeze({
    InteroperabilityIndex:   0x0001,
    InteroperabilityVersion: 0x0002
});

const exifImageTagNames        = new Map(Object.entries(EXIF_IMAGE_TAG).map(([name, tag]) => [tag, name]));
const exifTagNames             = new Map(Object.entries(EXIF_TAG).map(([name, tag]) => [tag, name]));
const interoperabilityTagNames = new Map(Object.entries(INTEROPERABILITY_TAG).map(([name, tag]) => [tag, name]));

export const TAG_NAMES = Object.freeze({
    [IFD.PRIMARY]: exifImageTagNames,
    [IFD.THUMBNAIL]: exifImageTagNames,
    [IFD.EXIF]: exifTagNames,
    [IFD.INTEROPERABILITY]: interoperabilityTagNames,
});

export const FLASH_BITS = Object.freeze({
    FIRED:           0x01,
    RETURN_SHIFT:    0x01,
    RESERVED_RETURN: 0x01,
    MODE_SHIFT:      0x03,
    FIELD_MASK:      0x03,
    NO_FUNCTION:     0x20,
    RED_EYE:         0x40,
    RESERVED_MASK:   0xff80
});
