export const policySignals = {
  title: 'Teks, QR & gambar berulang',
  subtitle:
    'Selain ambang NSFW, gambar postingan dan chat diperiksa untuk teks dalam gambar, QR code, dan gambar yang sama dari banyak akun. Gambar yang terkena ditahan untuk ditinjau moderator, tidak dihapus otomatis.',
  points: {
    after:
      'Berjalan di latar setelah unggahan selesai, jadi unggahan tidak melambat. Gambar bisa terlihat beberapa detik sebelum pemeriksaan selesai.',
    hold: 'Hanya menahan untuk ditinjau di Komunitas → Moderasi → Gambar ditahan. OCR bisa salah baca, jadi keputusan tetap di moderator.',
    cs: 'Chat CS tidak ikut diperiksa.',
    blocklist:
      'Gambar yang dihapus moderator otomatis masuk daftar blokir, sehingga unggahan ulang yang mirip langsung ditahan.',
    oss: 'Semua komponen open source dan berjalan di server sendiri tanpa internet: Tesseract (OCR), ZBar (QR code), dan perceptual hash.',
  },
  fields: {
    enabled: 'Aktifkan',
    enabledHint:
      'Saat mati, gambar baru tidak diperiksa teks, QR, maupun kemiripannya. Ambang NSFW tetap berlaku.',
    ocr: 'Baca teks dalam gambar (OCR)',
    ocrHint:
      'Teks dicek dengan kebijakan konten yang sama seperti postingan: nomor HP, tautan, frasa promosi, dan kata terlarang.',
    qr: 'Baca QR code',
    qrHint: 'Isi QR dicek dengan kebijakan konten, mis. tautan judi, phishing, atau grup chat.',
    duplicates: 'Tahan gambar berulang',
    duplicatesHint:
      'Gambar yang sama atau sangat mirip diunggah oleh banyak akun berbeda dalam jendela waktu.',
    duplicateAccounts: 'Jumlah akun',
    duplicateAccountsHint: 'Angka bulat {{min}}–{{max}}, termasuk pengunggah gambar.',
    duplicateHours: 'Jendela waktu (jam)',
    duplicateHoursHint: 'Angka bulat {{min}}–{{max}} jam.',
    blocklist: 'Tahan gambar yang mirip gambar terhapus',
    blocklistHint: 'Dibandingkan dengan gambar yang pernah dihapus moderator.',
  },
  problems: {
    range: 'Isi angka bulat {{min}}–{{max}}.',
  },
  status: {
    label: 'Status pemeriksaan',
    pending: 'Antrean menunggu',
    oldest: 'tertua {{age}} lalu',
    stale:
      'Gambar tertua sudah menunggu lebih dari {{minutes}} menit. Layanan image-signals mungkin mati atau kewalahan; cek Kesehatan sistem.',
    done: 'Selesai 24 jam',
    failed: 'Gagal 24 jam',
    held: 'Ditahan 7 hari',
    blocklist: 'Daftar blokir',
    blocklistValue_one: '{{value}} gambar',
    blocklistValue_other: '{{value}} gambar',
  },
  reasons: {
    text: 'Teks dalam gambar',
    qr: 'QR code',
    duplicate: 'Gambar berulang',
    blocklisted: 'Mirip gambar yang dihapus',
  },
  note: 'Catatan perubahan',
  noteHint: 'Opsional, maksimal 500 karakter. Tercatat di jejak audit bersama nilai lama dan baru.',
  confirmTitle: 'Simpan pengaturan pemeriksaan gambar?',
  confirmBody:
    'Berlaku untuk gambar yang diperiksa setelah disimpan. Gambar yang sudah ditahan tidak berubah.',
  confirmOff:
    'Gambar baru tidak akan diperiksa teks, QR, maupun kemiripannya sampai diaktifkan lagi. Gambar yang sudah ditahan tidak berubah.',
  saved: 'Pengaturan pemeriksaan gambar disimpan',
  unsaved: 'Ada perubahan yang belum disimpan.',
  upToDate: 'Sesuai dengan yang berlaku.',
}
