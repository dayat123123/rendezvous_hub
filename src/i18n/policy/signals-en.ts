import type { Translated } from '../id'
import type { policySignals as source } from './signals-id'

export const policySignals: Translated<typeof source> = {
  title: 'Text, QR & repeated images',
  subtitle:
    'Besides the NSFW thresholds, post and chat images are checked for text in the image, QR codes, and the same image from many accounts. Matching images are held for moderator review, never removed automatically.',
  points: {
    after:
      'Runs in the background after the upload finishes, so uploads do not slow down. An image can be visible for a few seconds before the check finishes.',
    hold: 'It only holds images for review in Community → Moderation → Held images. OCR can misread, so moderators make the decision.',
    cs: 'CS chats are not checked.',
    blocklist:
      'Images removed by a moderator go to the blocklist automatically, so similar re-uploads are held right away.',
    oss: 'Every component is open source and runs on our own server without internet: Tesseract (OCR), ZBar (QR codes), and a perceptual hash.',
  },
  fields: {
    enabled: 'Enable',
    enabledHint:
      'When off, new images are not checked for text, QR codes, or similarity. The NSFW thresholds still apply.',
    ocr: 'Read text in images (OCR)',
    ocrHint:
      'Text is checked with the same content policy as posts: phone numbers, links, promotion phrases, and banned words.',
    qr: 'Read QR codes',
    qrHint: 'QR content is checked with the content policy, e.g. gambling, phishing, or chat group links.',
    duplicates: 'Hold repeated images',
    duplicatesHint:
      'The same or a very similar image uploaded by many different accounts within the time window.',
    duplicateAccounts: 'Accounts',
    duplicateAccountsHint: 'Whole number {{min}}–{{max}}, including the uploader.',
    duplicateHours: 'Time window (hours)',
    duplicateHoursHint: 'Whole number {{min}}–{{max}} hours.',
    blocklist: 'Hold images similar to removed images',
    blocklistHint: 'Compared with images a moderator removed before.',
  },
  problems: {
    range: 'Enter a whole number {{min}}–{{max}}.',
  },
  status: {
    label: 'Check status',
    pending: 'Queue waiting',
    oldest: 'oldest {{age}} ago',
    stale:
      'The oldest image has waited more than {{minutes}} minutes. The image-signals service may be down or overloaded; check System health.',
    done: 'Done in 24 hours',
    failed: 'Failed in 24 hours',
    held: 'Held in 7 days',
    blocklist: 'Blocklist',
    blocklistValue_one: '{{value}} image',
    blocklistValue_other: '{{value}} images',
  },
  reasons: {
    text: 'Text in image',
    qr: 'QR code',
    duplicate: 'Repeated image',
    blocklisted: 'Looks like a removed image',
  },
  note: 'Change note',
  noteHint: 'Optional, up to 500 characters. Recorded in the audit trail with the old and new values.',
  confirmTitle: 'Save the image check settings?',
  confirmBody: 'Applies to images checked after saving. Images already held do not change.',
  confirmOff:
    'New images will not be checked for text, QR codes, or similarity until it is enabled again. Images already held do not change.',
  saved: 'Image check settings saved',
  unsaved: 'There are unsaved changes.',
  upToDate: 'Matches the settings in effect.',
}
