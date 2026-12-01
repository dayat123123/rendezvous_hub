import type { Translated } from '../id'
import type { moderationPriceAlerts as source } from './price-alerts-id'

export const moderationPriceAlerts: Translated<typeof source> = {
  title: 'Price alerts',
  subtitle:
    'Customers set price alerts in the app and get a notification when a stock price meets the condition. Alerts are evaluated against the intraday prices OLT sends during market hours.',
  data: {
    title: 'Intraday data status',
    lastBatch: 'Last batch',
    lastAsOf: 'Latest price time',
    stocksToday: 'Stocks today',
    batches: 'Batches today',
    rows: 'Rows today',
    invalid: 'Rows rejected',
    ignored: 'Rows ignored',
    triggered: 'Alerts triggered by batches',
    never: 'Never',
    empty: '–',
    wib: '{{time}} WIB',
    ago: {
      now: 'just now',
      minutes_one: '{{count}} minute ago',
      minutes_other: '{{count}} minutes ago',
      hours_one: '{{count}} hour ago',
      hours_other: '{{count}} hours ago',
      days_one: '{{count}} day ago',
      days_other: '{{count}} days ago',
    },
    stale: 'Intraday prices stopped arriving',
    staleHint:
      'No price batch for more than {{minutes}} minutes during market hours. Alerts are not evaluated until data resumes; check the intraday price sender at OLT.',
    neverReceived:
      'Price alerts are on, but no intraday price batch has ever arrived. The OLT sender is not connected yet, so alerts are not evaluated.',
    marketClosed:
      'The market is closed. Alerts are evaluated again when intraday prices arrive during market hours.',
    sender:
      'The price sender calls POST /integration/v1/market/quotes with an API key that has Send daily prices.',
    openApiKeys: 'Open API Integration',
    off: 'Price alerts are off. Customers cannot set new alerts and existing alerts are not evaluated.',
  },
  summary: {
    title: 'Summary',
    active: 'Active alerts',
    users: 'Customers with active alerts',
    stocks: 'Distinct stocks',
    triggeredToday: 'Triggered today',
    triggered7d: 'Triggered, 7 days',
    expired7d: 'Expired, 7 days',
    void7d: 'Cancelled by corporate action, 7 days',
    kindsTitle: 'Active alerts by kind',
  },
  kinds: {
    price_above: 'Price rises to',
    price_below: 'Price falls to',
    day_change: 'Daily change',
    ref_change: 'From reference price',
  },
  top: {
    title: 'Stocks with the most alerts',
    caption: 'Stocks with the most active alerts',
    cols: { stock: 'Stock', alerts: 'Active alerts', users: 'Customers' },
    empty: 'No active alerts yet.',
  },
  settings: {
    title: 'Price alert settings',
    subtitle: 'Only a Super Admin can change these. Every change is recorded in the audit trail.',
    readOnly: 'Read only. Only a Super Admin can change these settings.',
    on: 'On',
    off: 'Off',
    enabled: 'Turn on price alerts',
    enabledHint:
      'Customers can set price alerts in the app. Alerts are only evaluated while intraday prices are arriving.',
    maxActive: 'Active alerts per customer',
    maxActiveHint: '1–100 alerts running at the same time.',
    maxPerStock: 'Alerts per stock',
    maxPerStockHint: '1–20, no more than the active alert limit.',
    maxStocks: 'Distinct stocks per customer',
    maxStocksHint: '1–50, no more than the active alert limit.',
    expiryDays: 'Expiry options',
    expiryDaysHint: 'Expiry periods customers can choose, 1–4 options.',
    expiryOption: '{{days}} days',
    staleMinutes: 'Stale data limit (minutes)',
    staleMinutesHint:
      '1–15. If no price batch arrives for this long during market hours, System health raises a warning.',
    retentionDays: 'History retention (days)',
    retentionDaysHint: '30–365. Finished alerts are deleted after this period.',
    excluded: 'Excluded stocks',
    excludedHint:
      'Stock codes that cannot have alerts, separated by spaces, commas, or new lines. Up to {{max}} codes.',
    excludedCount: '{{count}} codes',
    excludedNone: 'None',
    errors: {
      maxActive: 'Enter a whole number from 1 to 100',
      maxPerStock: 'Enter a whole number from 1 to 20',
      maxStocks: 'Enter a whole number from 1 to 50',
      aboveActive: 'Must not exceed the active alert limit',
      expiryRequired: 'Choose at least one expiry period',
      expiryTooMany: 'Choose at most 4 expiry periods',
      staleMinutes: 'Enter a whole number from 1 to 15',
      retentionDays: 'Enter a whole number from 30 to 365',
      excludedTooMany: 'Up to 500 stock codes',
      excludedInvalid: 'Invalid codes: {{codes}}',
    },
    confirmTitle: 'Save price alert settings?',
    confirmBody: 'The new settings take effect in the app immediately and are recorded in the audit trail.',
    confirmOn:
      'Price alerts will turn on: customers can set alerts in the app. Make sure OLT is already sending intraday prices.',
    confirmOff:
      'Price alerts will turn off: customers cannot set new alerts and existing alerts are not evaluated.',
    saved: 'Price alert settings saved',
  },
}
