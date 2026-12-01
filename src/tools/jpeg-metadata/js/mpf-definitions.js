import { MPF_ENTRY_TAG } from './mpf-constants.js';

export const MP_TYPE_NAMES = new Map([
    [MPF_ENTRY_TAG.Undefined, 'Undefined'],
    [MPF_ENTRY_TAG.LargeThumbnailVGA, 'Large thumbnail (VGA)'],
    [MPF_ENTRY_TAG.LargeThumbnailFHD, 'Large thumbnail (Full HD)'],
    [MPF_ENTRY_TAG.Panorama, 'Panorama'],
    [MPF_ENTRY_TAG.DisparityImage, 'Disparity image'],
    [MPF_ENTRY_TAG.MultiAngleImage, 'Multi-angle image'],
    [MPF_ENTRY_TAG.BaselineMPPrimaryImage, 'Baseline MP primary image'],
    [MPF_ENTRY_TAG.GainMapImage, 'Gain map image']
]);
