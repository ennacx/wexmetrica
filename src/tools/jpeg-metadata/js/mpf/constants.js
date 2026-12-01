export const MPF_ENTRY_TAG = Object.freeze({
    Undefined:              0x000000,
    LargeThumbnailVGA:      0x010001,
    LargeThumbnailFHD:      0x010002,
    Panorama:               0x020001,
    DisparityImage:         0x020002,
    MultiAngleImage:        0x020003,
    BaselineMPPrimaryImage: 0x030000,
    GainMapImage:           0x050000,
});

export const MPF_IDENTIFIER_BYTES = 4;
export const MP_ENTRY_BYTES = 16;
export const MP_INDEX_TAG = Object.freeze({
    NumberOfImages: 0xb001,
    MPEntry:        0xb002,
});
