import { describe, expect, it } from 'vitest';
import { compactReferenceTitle } from './reference-title.utils';

describe('compactReferenceTitle', () => {
  it('writes a title of Bible references as compactly as a reference list', () => {
    expect(
      compactReferenceTitle(
        'Gen. 37:12-36, Gen. 39:1-23, Gen. 42:1-26, Gen. 42:27-38, Gen. 43:1-34, Gen. 45:1-28, ' +
          'Gen. 46:1-27, Gen. 46:28-47:12, Gen. 47:27-31, Gen. 49:29-50:14, Gen. 50:15-21, Gen. 50:22-25',
      ),
    ).toBe(
      'Genesis 37:12–36; 39:1–23; 42:1–38; 43:1–34; 45:1–28; 46:1–47:12; 47:27–31; 49:29–50:25',
    );
  });

  it('reads a full book name, several books and half verses', () => {
    expect(compactReferenceTitle('Matt. 9:27-38, Matt. 11:1-6')).toBe('Matthew 9:27–38; 11:1–6');
    expect(compactReferenceTitle('Mark 6:1-6a, Mark 6:6b-13')).toBe('Mark 6:1–13');
    expect(compactReferenceTitle('Luke 2:1-7, Acts 9:19b-30')).toBe('Luke 2:1–7; Acts 9:19–30');
    expect(compactReferenceTitle('John 4:4')).toBe('John 4:4');
  });

  it('leaves any other title alone', () => {
    expect(compactReferenceTitle('Joseph Sold Into Egypt')).toBeUndefined();
    expect(compactReferenceTitle('Psalms 60 and 108')).toBeUndefined();
    expect(compactReferenceTitle('Gen. 37:12-36, and more')).toBeUndefined();
    expect(compactReferenceTitle('')).toBeUndefined();
  });
});
