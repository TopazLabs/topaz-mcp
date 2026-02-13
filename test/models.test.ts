/**
 * Tests for src/api/models.ts — model selection and classification
 */
import { describe, it, expect } from 'vitest';
import {
  ENHANCE_MODELS,
  SHARPEN_MODELS,
  DENOISE_MODELS,
  isGenerativeEnhanceModel,
  isGenerativeSharpenModel,
  autoSelectEnhanceModel,
} from '../src/api/models.js';

// ---------------------------------------------------------------------------
// autoSelectEnhanceModel
// ---------------------------------------------------------------------------

describe('autoSelectEnhanceModel', () => {
  it('returns "Standard V2" by default (no hints)', () => {
    expect(autoSelectEnhanceModel({})).toBe('Standard V2');
  });

  it('returns "Text Refine" when hasText is true', () => {
    expect(autoSelectEnhanceModel({ hasText: true })).toBe('Text Refine');
  });

  it('returns "CGI" when isDigitalArt is true', () => {
    expect(autoSelectEnhanceModel({ isDigitalArt: true })).toBe('CGI');
  });

  it('returns "Low Resolution V2" when isLowResolution is true', () => {
    expect(autoSelectEnhanceModel({ isLowResolution: true })).toBe('Low Resolution V2');
  });

  it('returns "Recovery V2" when isCreative is true', () => {
    expect(autoSelectEnhanceModel({ isCreative: true })).toBe('Recovery V2');
  });

  it('hasText takes priority over isDigitalArt', () => {
    expect(autoSelectEnhanceModel({ hasText: true, isDigitalArt: true })).toBe('Text Refine');
  });

  it('isDigitalArt takes priority over isLowResolution', () => {
    expect(autoSelectEnhanceModel({ isDigitalArt: true, isLowResolution: true })).toBe('CGI');
  });
});

// ---------------------------------------------------------------------------
// All models exist in their maps
// ---------------------------------------------------------------------------

describe('model maps completeness', () => {
  it('ENHANCE_MODELS contains all standard models', () => {
    for (const name of ['Standard V2', 'Low Resolution V2', 'CGI', 'High Fidelity V2', 'Text Refine']) {
      expect(ENHANCE_MODELS).toHaveProperty(name);
    }
  });

  it('ENHANCE_MODELS contains all generative models', () => {
    for (const name of ['Redefine', 'Recovery V2', 'Standard MAX', 'Wonder', 'Bloom']) {
      expect(ENHANCE_MODELS).toHaveProperty(name);
    }
  });

  it('SHARPEN_MODELS contains all standard sharpen models', () => {
    for (const name of ['Standard', 'Strong', 'Lens Blur', 'Lens Blur V2', 'Motion Blur', 'Natural', 'Refocus', 'Wildlife', 'Portrait']) {
      expect(SHARPEN_MODELS).toHaveProperty(name);
    }
  });

  it('SHARPEN_MODELS contains Super Focus V2', () => {
    expect(SHARPEN_MODELS).toHaveProperty('Super Focus V2');
  });

  it('DENOISE_MODELS contains all denoise models', () => {
    for (const name of ['Normal', 'Strong', 'Extreme', 'Nyx High Fidelity']) {
      expect(DENOISE_MODELS).toHaveProperty(name);
    }
  });

  it('all enhance models have required fields', () => {
    for (const [name, info] of Object.entries(ENHANCE_MODELS)) {
      expect(info.description, `${name} missing description`).toBeTruthy();
      expect(info.type, `${name} missing type`).toMatch(/^(standard|generative)$/);
      expect(info.bestFor, `${name} missing bestFor`).toBeTruthy();
    }
  });
});

// ---------------------------------------------------------------------------
// Generative model detection
// ---------------------------------------------------------------------------

describe('isGenerativeEnhanceModel', () => {
  it('returns true for generative enhance models', () => {
    expect(isGenerativeEnhanceModel('Redefine')).toBe(true);
    expect(isGenerativeEnhanceModel('Recovery V2')).toBe(true);
    expect(isGenerativeEnhanceModel('Standard MAX')).toBe(true);
    expect(isGenerativeEnhanceModel('Wonder')).toBe(true);
    expect(isGenerativeEnhanceModel('Bloom')).toBe(true);
  });

  it('returns false for standard enhance models', () => {
    expect(isGenerativeEnhanceModel('Standard V2')).toBe(false);
    expect(isGenerativeEnhanceModel('CGI')).toBe(false);
    expect(isGenerativeEnhanceModel('Text Refine')).toBe(false);
    expect(isGenerativeEnhanceModel('Low Resolution V2')).toBe(false);
    expect(isGenerativeEnhanceModel('High Fidelity V2')).toBe(false);
  });

  it('returns false for nonsense input', () => {
    expect(isGenerativeEnhanceModel('NotAModel')).toBe(false);
  });
});

describe('isGenerativeSharpenModel', () => {
  it('returns true for Super Focus V2', () => {
    expect(isGenerativeSharpenModel('Super Focus V2')).toBe(true);
  });

  it('returns false for standard sharpen models', () => {
    expect(isGenerativeSharpenModel('Standard')).toBe(false);
    expect(isGenerativeSharpenModel('Strong')).toBe(false);
    expect(isGenerativeSharpenModel('Lens Blur')).toBe(false);
    expect(isGenerativeSharpenModel('Motion Blur')).toBe(false);
  });
});
