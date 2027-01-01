import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';

export default function App() {
  const [role, setRole] = useState(null);
  const [user, setUser] = useState(null);
  const [loginVal, setLoginVal] = useState('');
  const [loginMode, setLoginMode] = useState('warga');
  const [tab, setTab] = useState('beranda');
  const [struk, setStruk] = useState(null);

  const [pelanggan, setPelanggan] = useState([]);
  const [tagihan, setTagihan] = useState([]);
  const [pengelola, setPengelola] = useState([]);
  const [honor, setHonor] = useState([]);
  const [kas, setKas] = useState([]);
  const [config, setConfig] = useState({
    logo_data: '',
    nama_pam: 'PAM TIRTA BESTARI',
    alamat_pam: 'Dusun III Desa Gonting Malaha, Kec. Bandar Pulau 21275',
    sop_pelanggan: '',
    tarif_per_meter: '',
    biaya_admin_default: ''
  });

  const [fPlg, setFPlg] = useState({ no_pelanggan: '', nama: '', alamat: 'Dusun III Desa Gonting Malaha', no_hp: '', meter_awal: 0, biaya_pasang_baru: 0, status_pasang: 'Lunas' });
  const [fTgh, setFTgh] = useState({ pelanggan_id: '', bulan_tahun: 'Januari 2027', meter_lalu: '', meter_kini: '', harga_per_meter: '', biaya_beban: '', biaya_tambahan: '', ket_biaya_tambahan: '' });
  const [fPgl, setFPgl] = useState({ nama: '', jabatan: '', no_hp: '', pin_akses: '' });
  const [editPglId, setEditPglId] = useState(null);
  const [fHnr, setFHnr] = useState({ pengelola_id: '', bulan_tahun: 'Januari 2027', jenis_honor: 'Honor Tetap', nominal_honor: 0, keterangan: '' });
  const [fKas, setFKas] = useState({ jenis: 'Pengeluaran', kategori: 'Operasional', keterangan: '', jumlah: 1, harga_satuan: 0 });
  const [editKasId, setEditKasId] = useState(null);

  useEffect(() => { muatData(); }, []);

  async function muatData() {
    const [p, t, pg, h, k, cfg] = await Promise.all([
      supabase.from('pelanggan').select('*').order('no_pelanggan'),
      supabase.from('tagihan').select('*, pelanggan(nama, no_pelanggan, alamat, no_hp)').order('created_at', { ascending: false }),
      supabase.from('pengelola').select('*').order('created_at'),
      supabase.from('honor_pengelola').select('*, pengelola(nama, jabatan)').order('created_at', { ascending: false }),
      supabase.from('kas_pam').select('*').order('tanggal', { ascending: false }),
      supabase.from('pengaturan_pam').select('*').eq('id', 1).single()
    ]);
    if (p.data) setPelanggan(p.data);
    if (t.data) setTagihan(t.data);
    if (pg.data) setPengelola(pg.data);
    if (h.data) setHonor(h.data);
    if (k.data) setKas(k.data);
    if (cfg.data) {
      const tarifSet = cfg.data.tarif_per_meter !== null && cfg.data.tarif_per_meter !== undefined ? cfg.data.tarif_per_meter : '';
      const adminSet = cfg.data.biaya_admin_default !== null && cfg.data.biaya_admin_default !== undefined ? cfg.data.biaya_admin_default : '';
      setConfig({
        ...cfg.data,
        sop_pelanggan: cfg.data.sop_pelanggan || '',
        tarif_per_meter: tarifSet,
        biaya_admin_default: adminSet
      });
      setFTgh(prev => ({
        ...prev,
        harga_per_meter: tarifSet,
        biaya_beban: adminSet
      }));
    }
  }

  const rp = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);
  const masuk = kas.filter(x => x.jenis === 'Pemasukan').reduce((a, b) => a + b.nominal, 0);
  const keluar = kas.filter(x => x.jenis === 'Pengeluaran').reduce((a, b) => a + b.nominal, 0);

  const prosesLogin = (e) => {
    e.preventDefault();
    if (loginMode === 'warga') {
      const w = pelanggan.find(p => p.no_hp === loginVal.trim());
      if (!w) return alert('Nomor HP tidak terdaftar!');
      setRole('warga'); setUser(w); setTab('beranda');
    } else {
      const a = pengelola.find(p => p.pin_akses === loginVal.trim() && p.status === 'Aktif');
      if (!a) return alert('PIN Pengelola salah!');
      setRole('admin'); setUser(a); setTab('beranda');
    }
  };

  const addPlg = async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('pelanggan').insert([fPlg]);
    if (error) return alert(error.message);
    if (Number(fPlg.biaya_pasang_baru) > 0) {
      await supabase.from('kas_pam').insert([{ jenis: 'Pemasukan', kategori: 'Pasang Baru', keterangan: `Pasang Baru: ${fPlg.nama} (${fPlg.status_pasang})`, nominal: Number(fPlg.biaya_pasang_baru) }]);
    }
    setFPlg({ no_pelanggan: '', nama: '', alamat: 'Dusun III Desa Gonting Malaha', no_hp: '', meter_awal: 0, biaya_pasang_baru: 0, status_pasang: 'Lunas' });
    muatData(); alert('Pelanggan tersimpan!');
  };

  const hapusPlg = async (p) => {
    if (!window.confirm(`Hapus pelanggan ${p.nama}?`)) return;
    await supabase.from('pelanggan').delete().eq('id', p.id);
    muatData();
  };

    const pilihPlg = (id) => {
    const p = pelanggan.find(x => x.id === id);
    const riwayat = tagihan.filter(x => x.pelanggan_id === id);
    const meterTerakhir = riwayat.length > 0
      ? Math.max(...riwayat.map(x => Number(x.meter_kini) || 0))
      : (p ? Number(p.meter_awal) || 0 : 0);

    setFTgh({
      ...fTgh,
      pelanggan_id: id,
      meter_lalu: id ? meterTerakhir : '',
      meter_kini: '',
      harga_per_meter: config.tarif_per_meter !== '' ? config.tarif_per_meter : '',
      biaya_beban: config.biaya_admin_default !== '' ? config.biaya_admin_default : ''
    });
  };


  const addTgh = async (e) => {
    e.preventDefault();
    const mLalu = Number(fTgh.meter_lalu) || 0;
    const mKini = Number(fTgh.meter_kini) || 0;
    if (mKini < mLalu) return alert('Meter kini tidak boleh lebih kecil dari meter lalu!');
    const pakai = mKini - mLalu;
    const hrgMeter = Number(fTgh.harga_per_meter) || 0;
    const bAdmin = Number(fTgh.biaya_beban) || 0;
    const bTambahan = Number(fTgh.biaya_tambahan) || 0;
    const totalTagihan = bAdmin + (pakai * hrgMeter) + bTambahan;

    const plg = pelanggan.find(x => x.id === fTgh.pelanggan_id);
    const { error } = await supabase.from('tagihan').insert([{
      pelanggan_id: fTgh.pelanggan_id,
      bulan_tahun: fTgh.bulan_tahun,
      meter_lalu: mLalu,
      meter_kini: mKini,
      pemakaian: pakai,
      harga_per_meter: hrgMeter,
      biaya_beban: bAdmin,
      biaya_tambahan: bTambahan,
      ket_biaya_tambahan: fTgh.ket_biaya_tambahan,
      total_tagihan: totalTagihan
    }]);
    if (error) return alert(error.message);

    await supabase.from('kas_pam').insert([{
      jenis: 'Pemasukan',
      kategori: 'Tagihan Air',
      keterangan: `Tagihan Air ${fTgh.bulan_tahun} - ${plg?.nama} (${plg?.no_pelanggan}) [${pakai} m³]`,
      nominal: totalTagihan
    }]);

    setFTgh({
      pelanggan_id: '',
      bulan_tahun: 'Januari 2027',
      meter_lalu: '',
      meter_kini: '',
      harga_per_meter: config.tarif_per_meter !== '' ? config.tarif_per_meter : '',
      biaya_beban: config.biaya_admin_default !== '' ? config.biaya_admin_default : '',
      biaya_tambahan: '',
      ket_biaya_tambahan: ''
    });
    muatData();
    alert('Tagihan tersimpan & otomatis masuk Buku Kas!');
  };

  const lunasi = async (t) => {
    await supabase.from('tagihan').update({ status_bayar: 'Lunas', tanggal_bayar: new Date().toISOString() }).eq('id', t.id);
    muatData();
  };

  const simpanPgl = async (e) => {
    e.preventDefault();
    if (editPglId) {
      await supabase.from('pengelola').update(fPgl).eq('id', editPglId);
      setEditPglId(null);
    } else {
      await supabase.from('pengelola').insert([fPgl]);
    }
    setFPgl({ nama: '', jabatan: '', no_hp: '', pin_akses: '' });
    muatData();
  };

  const hapusPgl = async (pg) => {
    if (pengelola.length <= 1) return alert('Minimal harus tersisa 1 pengurus aktif!');
    if (!window.confirm(`Hapus pengurus ${pg.nama}?`)) return;
    await supabase.from('pengelola').delete().eq('id', pg.id);
    muatData();
  };

  const addHnr = async (e) => {
    e.preventDefault();
    const pg = pengelola.find(x => x.id === fHnr.pengelola_id);
    await supabase.from('honor_pengelola').insert([{ ...fHnr, nominal_honor: Number(fHnr.nominal_honor) }]);
    await supabase.from('kas_pam').insert([{ jenis: 'Pengeluaran', kategori: fHnr.jenis_honor, keterangan: `${fHnr.jenis_honor} (${fHnr.bulan_tahun}) - ${pg?.nama}: ${fHnr.keterangan}`, nominal: Number(fHnr.nominal_honor) }]);
    setFHnr({ pengelola_id: '', bulan_tahun: 'Januari 2027', jenis_honor: 'Honor Tetap', nominal_honor: 0, keterangan: '' });
    muatData(); alert('Honor tersimpan!');
  };

  const simpanKas = async (e) => {
    e.preventDefault();
    const jml = Number(fKas.jumlah) || 1;
    const hrg = Number(fKas.harga_satuan) || 0;
    const total = jml * hrg;
    const ketLengkap = jml > 1 ? `${fKas.keterangan} (${jml} x ${rp(hrg)})` : fKas.keterangan;
    if (editKasId) {
      await supabase.from('kas_pam').update({ jenis: fKas.jenis, kategori: fKas.kategori, keterangan: ketLengkap, nominal: total }).eq('id', editKasId);
      setEditKasId(null);
    } else {
      await supabase.from('kas_pam').insert([{ jenis: fKas.jenis, kategori: fKas.kategori, keterangan: ketLengkap, nominal: total }]);
    }
    setFKas({ jenis: 'Pengeluaran', kategori: 'Operasional', keterangan: '', jumlah: 1, harga_satuan: 0 });
    muatData();
  };

  const hapusKas = async (k) => {
    if (!window.confirm(`Hapus catatan kas "${k.keterangan}"?`)) return;
    await supabase.from('kas_pam').delete().eq('id', k.id);
    muatData();
  };

  const resetPembukuan = async (mode) => {
    const pin = window.prompt('PERINGATAN: Data yang direset tidak dapat dikembalikan.\nMasukkan PIN Anda untuk konfirmasi Reset:');
    if (pin !== user.pin_akses) return alert('PIN salah! Reset dibatalkan.');
    await supabase.from('kas_pam').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await supabase.from('tagihan').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await supabase.from('honor_pengelola').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (mode === 'semua') {
      await supabase.from('pelanggan').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    }
    muatData();
        alert('Catatan pembukuan berhasil direset bersih!');
  };

  const uploadLogo = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const max = 200;
        const scale = max / Math.max(img.width, img.height);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        setConfig({ ...config, logo_data: canvas.toDataURL('image/png', 0.85) });
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const simpanPengaturan = async (e) => {
    e.preventDefault();
    const tarifBaru = config.tarif_per_meter !== '' ? Number(config.tarif_per_meter) : null;
    const adminBaru = config.biaya_admin_default !== '' ? Number(config.biaya_admin_default) : null;
    const { error } = await supabase.from('pengaturan_pam').upsert({
      id: 1,
      logo_data: config.logo_data,
      nama_pam: config.nama_pam,
      alamat_pam: config.alamat_pam,
      sop_pelanggan: config.sop_pelanggan,
      tarif_per_meter: tarifBaru,
      biaya_admin_default: adminBaru
    });
    if (error) return alert('Gagal menyimpan: ' + error.message);
    muatData();
    alert('Ketetapan Tarif, Biaya Admin & SOP tersimpan permanen!');
  };

  const el = React.createElement;
  const renderLogo = (cls = 'w-14 h-14 mx-auto mb-2 object-contain') =>
    config.logo_data
      ? el('img', { src: config.logo_data, alt: 'Logo PAM', className: cls })
      : el('div', { className: 'w-14 h-14 mx-auto mb-2 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-lg border border-sky-300' }, 'TB');

  if (!role) {
    return el('div', { className: 'min-h-screen flex items-center justify-center p-4 bg-sky-900' },
      el('div', { className: 'bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4' },
        el('div', { className: 'text-center' },
          renderLogo('w-16 h-16 mx-auto mb-2 object-contain'),
          el('h1', { className: 'text-xl font-bold text-sky-900' }, config.nama_pam),
          el('p', { className: 'text-xs text-slate-500' }, config.alamat_pam)
        ),
        el('div', { className: 'flex bg-slate-100 p-1 rounded-lg text-sm' },
          el('button', { type: 'button', onClick: () => setLoginMode('warga'), className: `flex-1 py-2 rounded-md font-medium ${loginMode === 'warga' ? 'bg-white shadow text-sky-700' : ''}` }, 'Warga (No HP)'),
          el('button', { type: 'button', onClick: () => setLoginMode('admin'), className: `flex-1 py-2 rounded-md font-medium ${loginMode === 'admin' ? 'bg-white shadow text-sky-700' : ''}` }, 'Pengelola (PIN)')
        ),
        el('form', { onSubmit: prosesLogin, className: 'space-y-3' },
          el('input', { type: loginMode === 'warga' ? 'text' : 'password', required: true, value: loginVal, onChange: e => setLoginVal(e.target.value), placeholder: loginMode === 'warga' ? 'Masukkan No HP Terdaftar' : 'Masukkan PIN Pengelola', className: 'w-full border rounded-lg px-3 py-2.5 text-sm' }),
          el('button', { type: 'submit', className: 'w-full bg-sky-700 text-white py-2.5 rounded-lg font-semibold text-sm' }, 'Masuk Aplikasi')
        )
      )
    );
  }

  if (struk) {
    const hrgSatuanStruk = struk.harga_per_meter || Number(config.tarif_per_meter) || 0;
    return el('div', { className: 'min-h-screen bg-slate-200 p-4 flex flex-col items-center' },
      el('div', { className: 'no-print mb-4 flex gap-2' },
        el('button', { onClick: () => window.print(), className: 'bg-sky-700 text-white px-4 py-2 rounded-lg text-sm' }, 'Cetak / Simpan PDF'),
        el('button', { onClick: () => setStruk(null), className: 'bg-slate-600 text-white px-4 py-2 rounded-lg text-sm' }, 'Kembali')
      ),
      el('div', { className: 'bg-white p-6 rounded-lg shadow max-w-md w-full border text-sm space-y-2' },
        el('div', { className: 'text-center border-b pb-3' },
          renderLogo('w-12 h-12 mx-auto mb-1 object-contain'),
          el('h2', { className: 'font-bold text-lg' }, config.nama_pam),
          el('p', { className: 'text-xs text-slate-500' }, config.alamat_pam),
          el('p', { className: 'font-semibold mt-1' }, 'STRUK PEMAKAIAN AIR')
        ),
        el('p', null, `No / Nama: ${struk.pelanggan?.no_pelanggan} - ${struk.pelanggan?.nama}`),
        el('p', null, `Periode: ${struk.bulan_tahun}`),
        el('p', null, `Meter: ${struk.meter_lalu} s/d ${struk.meter_kini} (${struk.pemakaian} m³)`),
        el('p', null, `Biaya Admin / Beban: ${rp(struk.biaya_beban)}`),
        el('p', null, `Pemakaian (${struk.pemakaian} m³ x ${rp(hrgSatuanStruk)}): ${rp(struk.pemakaian * hrgSatuanStruk)}`),
        struk.biaya_tambahan > 0 ? el('p', { className: 'text-amber-700' }, `Biaya Tambahan (${struk.ket_biaya_tambahan}): ${rp(struk.biaya_tambahan)}`) : null,
        el('p', { className: 'font-bold text-base border-t pt-2' }, `TOTAL: ${rp(struk.total_tagihan)} (${struk.status_bayar})`)
      )
    );
  }

  const tabs = role === 'warga'
    ? [['beranda', 'Beranda & SOP'], ['tagihan', 'Tagihan Saya'], ['kas', 'Transparansi Kas'], ['honor', 'Pengelola & Honor']]
    : [['beranda', 'Beranda & SOP'], ['meter', 'Catat Meter'], ['pelanggan', 'Pelanggan'], ['honor', 'Pengelola & Honor'], ['kas', 'Buku Kas'], ['pengaturan', 'Pengaturan PAM']];

  const pakaiPreview = Math.max(0, (Number(fTgh.meter_kini) || 0) - (Number(fTgh.meter_lalu) || 0));
  const totalPreview = (Number(fTgh.biaya_beban) || 0) + (pakaiPreview * (Number(fTgh.harga_per_meter) || 0)) + (Number(fTgh.biaya_tambahan) || 0);

  return el('div', { className: 'min-h-screen pb-10' },
    el('header', { className: 'bg-sky-800 text-white p-4' },
      el('div', { className: 'max-w-4xl mx-auto flex justify-between items-center gap-2' },
        el('div', { className: 'flex items-center gap-3' },
          config.logo_data ? el('img', { src: config.logo_data, className: 'w-10 h-10 rounded bg-white p-1 object-contain' }) : null,
          el('div', null,
            el('h1', { className: 'font-bold text-base md:text-lg' }, config.nama_pam),
            el('p', { className: 'text-xs text-sky-200' }, `${config.alamat_pam} • ${user.nama}`)
          )
        ),
        el('div', { className: 'no-print flex gap-2' },
          el('button', { onClick: () => window.print(), className: 'bg-sky-700 px-3 py-1.5 rounded text-xs' }, 'Cetak'),
          el('button', { onClick: () => { setRole(null); setUser(null); setLoginVal(''); }, className: 'bg-red-600 px-3 py-1.5 rounded text-xs' }, 'Keluar')
        )
      )
    ),
    el('nav', { className: 'no-print bg-white border-b flex overflow-x-auto max-w-4xl mx-auto' },
      tabs.map(([k, label]) => el('button', { key: k, onClick: () => setTab(k), className: `px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap ${tab === k ? 'border-sky-700 text-sky-700' : 'border-transparent'}` }, label))
    ),
    el('main', { className: 'max-w-4xl mx-auto p-4 space-y-5' },
      el('div', { className: 'grid grid-cols-3 gap-2 text-center' },
        el('div', { className: 'bg-white p-3 rounded-xl border' }, el('p', { className: 'text-xs text-slate-500' }, 'Pemasukan'), el('p', { className: 'font-bold text-emerald-600 text-sm' }, rp(masuk))),
        el('div', { className: 'bg-white p-3 rounded-xl border' }, el('p', { className: 'text-xs text-slate-500' }, 'Pengeluaran'), el('p', { className: 'font-bold text-red-600 text-sm' }, rp(keluar))),
        el('div', { className: 'bg-white p-3 rounded-xl border' }, el('p', { className: 'text-xs text-slate-500' }, 'Saldo Kas'), el('p', { className: 'font-bold text-sky-700 text-sm' }, rp(masuk - keluar)))
      ),
      tab === 'beranda' && el('div', { className: 'space-y-4' },
        el('div', { className: 'bg-white p-5 rounded-xl border space-y-4' },
          el('div', { className: 'flex items-center gap-3 border-b pb-3' },
            config.logo_data ? el('img', { src: config.logo_data, className: 'w-12 h-12 object-contain' }) : null,
            el('div', null,
              el('h2', { className: 'font-bold text-base text-sky-900' }, `Selamat Datang di ${config.nama_pam}`),
              el('p', { className: 'text-xs text-slate-500' }, config.alamat_pam)
            )
          ),
          el('div', { className: 'grid grid-cols-2 gap-3' },
            el('div', { className: 'bg-sky-50 border border-sky-200 rounded-lg p-3' },
              el('p', { className: 'text-xs text-sky-700 font-medium' }, 'Tarif Pemakaian Air'),
              el('p', { className: 'text-base font-bold text-sky-950' }, config.tarif_per_meter !== '' ? `${rp(config.tarif_per_meter)} / m³` : '-')
            ),
            el('div', { className: 'bg-emerald-50 border border-emerald-200 rounded-lg p-3' },
              el('p', { className: 'text-xs text-emerald-700 font-medium' }, 'Biaya Admin / Beban'),
              el('p', { className: 'text-base font-bold text-emerald-950' }, config.biaya_admin_default !== '' ? `${rp(config.biaya_admin_default)} / bulan` : '-')
            )
          ),
          el('h3', { className: 'font-bold text-sm text-slate-800' }, 'SOP & Peraturan Pelanggan PAM'),
          el('div', { className: 'bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm text-slate-700 whitespace-pre-line leading-relaxed min-h-[80px]' }, config.sop_pelanggan || '')
        ),
        role === 'admin' && el('form', { onSubmit: simpanPengaturan, className: 'no-print bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h3', { className: 'font-bold text-sky-800' }, 'Tetapkan SOP & Ketentuan Pelanggan (Tampil di Beranda)'),
          el('textarea', { rows: 5, value: config.sop_pelanggan || '', onChange: e => setConfig({ ...config, sop_pelanggan: e.target.value }), className: 'border rounded p-2.5 w-full text-sm', placeholder: 'Tulis SOP & ketentuan pelanggan di sini...' }),
          el('button', { type: 'submit', className: 'bg-sky-700 text-white px-4 py-2 rounded-lg font-semibold text-xs' }, 'Simpan SOP')
        )
      ),
      tab === 'tagihan' && el('div', { className: 'bg-white p-4 rounded-xl border space-y-2' },
        el('h2', { className: 'font-bold' }, `Tagihan Air: ${user.nama}`),
        tagihan.filter(t => t.pelanggan_id === user.id).map(t => el('div', { key: t.id, className: 'border-b py-2 flex justify-between items-center text-sm' },
          el('div', null, el('p', { className: 'font-bold' }, `${t.bulan_tahun} (${t.pemakaian} m³)`), el('p', { className: 'text-xs text-slate-500' }, `Meter: ${t.meter_lalu} - ${t.meter_kini} | Admin: ${rp(t.biaya_beban)} | Tambahan: ${rp(t.biaya_tambahan)}`)),
          el('div', { className: 'text-right' }, el('p', { className: 'font-bold text-sky-700' }, `${rp(t.total_tagihan)} (${t.status_bayar})`), el('button', { onClick: () => setStruk(t), className: 'text-xs text-sky-700 underline' }, 'Cetak Struk'))
        ))
      ),
      tab === 'meter' && el('div', { className: 'space-y-4' },
        el('form', { onSubmit: addTgh, className: 'no-print bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h2', { className: 'font-bold' }, 'Catat Meter & Hitung Tagihan'),
          el('select', { required: true, value: fTgh.pelanggan_id, onChange: e => pilihPlg(e.target.value), className: 'border rounded p-2 w-full' }, el('option', { value: '' }, '-- Pilih Pelanggan --'), pelanggan.map(p => el('option', { key: p.id, value: p.id }, `${p.no_pelanggan} - ${p.nama}`))),
          el('input', { placeholder: 'Periode (Januari 2027)', required: true, value: fTgh.bulan_tahun, onChange: e => setFTgh({ ...fTgh, bulan_tahun: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('div', { className: 'grid grid-cols-2 gap-2' },
                         el('div', null,
              el('label', { className: 'text-xs text-slate-500' }, 'Meter Terakhir (Otomatis)'),
              el('input', { type: 'number', placeholder: 'Otomatis', required: true, value: fTgh.meter_lalu, onChange: e => setFTgh({ ...fTgh, meter_lalu: e.target.value }), className: 'border rounded p-2 w-full bg-slate-50 font-semibold' })
            ),

            el('div', null, el('label', { className: 'text-xs text-slate-500' }, 'Meter Bulan Ini'), el('input', { type: 'number', placeholder: 'Isi manual', required: true, value: fTgh.meter_kini, onChange: e => setFTgh({ ...fTgh, meter_kini: e.target.value }), className: 'border rounded p-2 w-full' }))
          ),
          el('div', { className: 'grid grid-cols-2 gap-2' },
            el('div', null, el('label', { className: 'text-xs text-slate-500' }, 'Harga per Meter (Rp)'), el('input', { type: 'number', placeholder: 'Isi tarif / m³', required: true, value: fTgh.harga_per_meter, onChange: e => setFTgh({ ...fTgh, harga_per_meter: e.target.value }), className: 'border rounded p-2 w-full' })),
            el('div', null, el('label', { className: 'text-xs text-slate-500' }, 'Biaya Admin / Beban (Rp)'), el('input', { type: 'number', placeholder: 'Isi biaya admin', required: true, value: fTgh.biaya_beban, onChange: e => setFTgh({ ...fTgh, biaya_beban: e.target.value }), className: 'border rounded p-2 w-full' }))
          ),
          el('input', { type: 'number', placeholder: 'Biaya Tambahan Rp (Opsional)', value: fTgh.biaya_tambahan, onChange: e => setFTgh({ ...fTgh, biaya_tambahan: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('input', { placeholder: 'Keterangan biaya tambahan', value: fTgh.ket_biaya_tambahan, onChange: e => setFTgh({ ...fTgh, ket_biaya_tambahan: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('div', { className: 'bg-sky-50 p-2.5 rounded-lg flex justify-between items-center text-xs font-bold text-sky-900' },
            el('span', null, `Pemakaian: ${pakaiPreview} m³`),
            el('span', null, `Total Tagihan: ${rp(totalPreview)}`)
          ),
          el('button', { type: 'submit', className: 'bg-sky-700 text-white px-4 py-2 rounded w-full font-semibold' }, 'Simpan Tagihan (Otomatis Masuk Kas)')
        ),
        el('div', { className: 'bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h2', { className: 'font-bold' }, 'Daftar Tagihan'),
          tagihan.map(t => el('div', { key: t.id, className: 'border-b py-2 flex justify-between items-center' },
            el('div', null, el('p', { className: 'font-bold' }, `${t.pelanggan?.no_pelanggan} - ${t.pelanggan?.nama} (${t.bulan_tahun})`), el('p', { className: 'text-xs text-slate-500' }, `Meter ${t.meter_lalu}→${t.meter_kini} (${t.pemakaian} m³ × ${rp(t.harga_per_meter || 0)}) + Admin ${rp(t.biaya_beban)}`)),
            el('div', { className: 'flex items-center gap-2' },
              el('span', { className: 'font-bold' }, `${rp(t.total_tagihan)} (${t.status_bayar})`),
              t.status_bayar !== 'Lunas' && el('button', { onClick: () => lunasi(t), className: 'bg-emerald-600 text-white px-2 py-1 rounded text-xs' }, 'Lunasi'),
              el('button', { onClick: () => setStruk(t), className: 'text-sky-700 underline text-xs' }, 'Struk')
            )
          ))
        )
      ),
      tab === 'pelanggan' && el('div', { className: 'space-y-4' },
        el('form', { onSubmit: addPlg, className: 'no-print bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h2', { className: 'font-bold' }, 'Tambah Pelanggan & Biaya Pasang Baru Manual'),
          el('input', { placeholder: 'No Pelanggan (TB-002)', required: true, value: fPlg.no_pelanggan, onChange: e => setFPlg({ ...fPlg, no_pelanggan: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('input', { placeholder: 'Nama Warga', required: true, value: fPlg.nama, onChange: e => setFPlg({ ...fPlg, nama: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('input', { placeholder: 'No HP (Login Warga)', required: true, value: fPlg.no_hp, onChange: e => setFPlg({ ...fPlg, no_hp: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('input', { type: 'number', placeholder: 'Meter Awal', value: fPlg.meter_awal || '', onChange: e => setFPlg({ ...fPlg, meter_awal: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('input', { type: 'number', placeholder: 'Biaya Pasang Baru (Rp)', value: fPlg.biaya_pasang_baru || '', onChange: e => setFPlg({ ...fPlg, biaya_pasang_baru: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('select', { value: fPlg.status_pasang, onChange: e => setFPlg({ ...fPlg, status_pasang: e.target.value }), className: 'border rounded p-2 w-full' }, el('option', { value: 'Lunas' }, 'Pasang Baru: Lunas'), el('option', { value: 'Cicil' }, 'Pasang Baru: Cicil')),
          el('button', { type: 'submit', className: 'bg-sky-700 text-white px-4 py-2 rounded w-full font-semibold' }, 'Simpan Pelanggan')
        ),
        el('div', { className: 'bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h2', { className: 'font-bold' }, `Pelanggan Aktif (${pelanggan.length})`),
          pelanggan.map(p => el('div', { key: p.id, className: 'border-b py-2 flex justify-between items-center' },
            el('div', null, el('p', { className: 'font-bold' }, `${p.no_pelanggan} - ${p.nama}`), el('p', { className: 'text-xs text-slate-500' }, `HP: ${p.no_hp} • Meter Awal: ${p.meter_awal}`)),
            el('div', { className: 'flex items-center gap-2' },
              el('span', { className: 'text-xs font-medium' }, `${rp(p.biaya_pasang_baru)} (${p.status_pasang})`),
              el('button', { onClick: () => hapusPlg(p), className: 'no-print bg-red-100 text-red-700 px-2 py-1 rounded text-xs' }, 'Hapus')
            )
          ))
        )
      ),
      tab === 'honor' && el('div', { className: 'space-y-4' },
        role === 'admin' && el('div', { className: 'no-print grid md:grid-cols-2 gap-4 text-sm' },
          el('form', { onSubmit: simpanPgl, className: 'bg-white p-4 rounded-xl border space-y-2' },
            el('h3', { className: 'font-bold' }, editPglId ? 'Edit Data Pengurus' : 'Tambah Pengurus'),
            el('input', { placeholder: 'Nama', required: true, value: fPgl.nama, onChange: e => setFPgl({ ...fPgl, nama: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('input', { placeholder: 'Jabatan', required: true, value: fPgl.jabatan, onChange: e => setFPgl({ ...fPgl, jabatan: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('input', { placeholder: 'No HP', value: fPgl.no_hp, onChange: e => setFPgl({ ...fPgl, no_hp: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('input', { placeholder: 'PIN Login', required: true, value: fPgl.pin_akses, onChange: e => setFPgl({ ...fPgl, pin_akses: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('div', { className: 'flex gap-2' },
              el('button', { type: 'submit', className: 'bg-sky-700 text-white py-2 rounded w-full font-semibold' }, editPglId ? 'Simpan Perubahan' : 'Simpan Pengurus'),
              editPglId && el('button', { type: 'button', onClick: () => { setEditPglId(null); setFPgl({ nama: '', jabatan: '', no_hp: '', pin_akses: '' }); }, className: 'bg-slate-400 text-white px-3 rounded' }, 'Batal')
            )
          ),
          el('form', { onSubmit: addHnr, className: 'bg-white p-4 rounded-xl border space-y-2' },
            el('h3', { className: 'font-bold' }, 'Catat Honor Tetap / Tambahan'),
            el('select', { required: true, value: fHnr.pengelola_id, onChange: e => setFHnr({ ...fHnr, pengelola_id: e.target.value }), className: 'border rounded p-2 w-full' }, el('option', { value: '' }, '-- Pilih Pengelola --'), pengelola.map(p => el('option', { key: p.id, value: p.id }, `${p.nama} (${p.jabatan})`))),
            el('select', { value: fHnr.jenis_honor, onChange: e => setFHnr({ ...fHnr, jenis_honor: e.target.value }), className: 'border rounded p-2 w-full' }, el('option', { value: 'Honor Tetap' }, 'Honor Tetap'), el('option', { value: 'Honor Tambahan' }, 'Honor Tambahan')),
            el('input', { placeholder: 'Periode', value: fHnr.bulan_tahun, onChange: e => setFHnr({ ...fHnr, bulan_tahun: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('input', { type: 'number', placeholder: 'Nominal Honor Rp', required: true, value: fHnr.nominal_honor || '', onChange: e => setFHnr({ ...fHnr, nominal_honor: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('input', { placeholder: 'Keterangan pekerjaan', value: fHnr.keterangan, onChange: e => setFHnr({ ...fHnr, keterangan: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('button', { type: 'submit', className: 'bg-emerald-700 text-white py-2 rounded w-full font-semibold' }, 'Simpan Honor')
          )
        ),
        el('div', { className: 'bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h2', { className: 'font-bold' }, 'Daftar Pengurus & Transparansi Honor'),
          pengelola.map(p => el('div', { key: p.id, className: 'border-b py-1.5 flex justify-between items-center text-xs' },
            el('span', null, `• ${p.nama} (${p.jabatan})`),
            role === 'admin' && el('div', { className: 'no-print flex gap-2' },
              el('button', { onClick: () => { setEditPglId(p.id); setFPgl({ nama: p.nama, jabatan: p.jabatan, no_hp: p.no_hp || '', pin_akses: p.pin_akses }); }, className: 'text-sky-700 underline' }, 'Ganti'),
              el('button', { onClick: () => hapusPgl(p), className: 'text-red-600 underline' }, 'Hapus')
            )
          )),
          el('hr', { className: 'my-2' }),
          honor.map(h => el('div', { key: h.id, className: 'border-b py-2 flex justify-between' },
            el('div', null, el('p', { className: 'font-bold' }, `${h.pengelola?.nama} - ${h.jenis_honor} (${h.bulan_tahun})`), el('p', { className: 'text-xs text-slate-500' }, h.keterangan || '-')),
            el('p', { className: 'font-bold' }, rp(h.nominal_honor))
          ))
        )
      ),
      tab === 'kas' && el('div', { className: 'space-y-4' },
        role === 'admin' && el('form', { onSubmit: simpanKas, className: 'no-print bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h2', { className: 'font-bold' }, editKasId ? 'Edit Catatan Pembukuan Kas' : 'Catat Transaksi Kas (Pemasukan / Pengeluaran)'),
          el('select', { value: fKas.jenis, onChange: e => setFKas({ ...fKas, jenis: e.target.value }), className: 'border rounded p-2 w-full' }, el('option', { value: 'Pengeluaran' }, 'Pengeluaran'), el('option', { value: 'Pemasukan' }, 'Pemasukan')),
          el('input', { placeholder: 'Keterangan barang / transaksi', required: true, value: fKas.keterangan, onChange: e => setFKas({ ...fKas, keterangan: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('div', { className: 'grid grid-cols-2 gap-2' },
            el('input', { type: 'number', min: 1, placeholder: 'Jumlah', required: true, value: fKas.jumlah || '', onChange: e => setFKas({ ...fKas, jumlah: e.target.value }), className: 'border rounded p-2' }),
            el('input', { type: 'number', placeholder: 'Harga Satuan (Rp)', required: true, value: fKas.harga_satuan || '', onChange: e => setFKas({ ...fKas, harga_satuan: e.target.value }), className: 'border rounded p-2' })
          ),
          el('p', { className: 'text-right font-bold text-sky-700 text-xs' }, `Total: ${rp((Number(fKas.jumlah) || 0) * (Number(fKas.harga_satuan) || 0))}`),
          el('div', { className: 'flex gap-2' },
            el('button', { type: 'submit', className: 'bg-sky-700 text-white py-2 rounded w-full font-semibold' }, editKasId ? 'Simpan Perubahan Kas' : 'Simpan Kas'),
            editKasId && el('button', { type: 'button', onClick: () => { setEditKasId(null); setFKas({ jenis: 'Pengeluaran', kategori: 'Operasional', keterangan: '', jumlah: 1, harga_satuan: 0 }); }, className: 'bg-slate-400 text-white px-3 rounded' }, 'Batal')
          )
        ),
        el('div', { className: 'bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h2', { className: 'font-bold' }, 'Transparansi Buku Kas PAM'),
          kas.map(k => el('div', { key: k.id, className: 'border-b py-2 flex justify-between items-center gap-2' },
            el('div', null, el('p', { className: 'font-medium' }, k.keterangan), el('p', { className: 'text-xs text-slate-500' }, `${k.tanggal} • ${k.kategori}`)),
            el('div', { className: 'flex items-center gap-2' },
              el('p', { className: `font-bold ${k.jenis === 'Pemasukan' ? 'text-emerald-600' : 'text-red-600'}` }, `${k.jenis === 'Pemasukan' ? '+' : '-'} ${rp(k.nominal)}`),
              role === 'admin' && el('div', { className: 'no-print flex gap-1.5 text-xs' },
                el('button', { onClick: () => { setEditKasId(k.id); setFKas({ jenis: k.jenis, kategori: k.kategori || 'Operasional', keterangan: k.keterangan, jumlah: 1, harga_satuan: k.nominal }); }, className: 'text-sky-700 underline' }, 'Edit'),
                el('button', { onClick: () => hapusKas(k), className: 'text-red-600 underline' }, 'Hapus')
              )
            )
          ))
        )
      ),
      tab === 'pengaturan' && role === 'admin' && el('div', { className: 'space-y-6 max-w-lg mx-auto' },
        el('form', { onSubmit: simpanPengaturan, className: 'bg-white p-4 rounded-xl border space-y-3 text-sm' },
          el('h2', { className: 'font-bold text-base' }, 'Pengaturan Logo, Nama, Alamat & Ketetapan Tarif'),
          renderLogo('w-20 h-20 mx-auto object-contain border rounded p-1'),
          el('div', null,
            el('label', { className: 'block text-xs font-semibold mb-1' }, 'Ganti Logo PAM (PNG/JPG)'),
            el('input', { type: 'file', accept: 'image/*', onChange: uploadLogo, className: 'border rounded p-2 w-full text-xs' })
          ),
          el('div', null,
            el('label', { className: 'block text-xs font-semibold mb-1' }, 'Nama PAM'),
            el('input', { required: true, value: config.nama_pam, onChange: e => setConfig({ ...config, nama_pam: e.target.value }), className: 'border rounded p-2 w-full' })
          ),
          el('div', null,
            el('label', { className: 'block text-xs font-semibold mb-1' }, 'Alamat Lengkap PAM'),
            el('input', { required: true, value: config.alamat_pam, onChange: e => setConfig({ ...config, alamat_pam: e.target.value }), className: 'border rounded p-2 w-full' })
          ),
          el('div', { className: 'grid grid-cols-2 gap-2' },
            el('div', null,
              el('label', { className: 'block text-xs font-semibold mb-1' }, 'Tetapkan Tarif / m³ (Rp)'),
              el('input', { type: 'number', placeholder: 'Kosong', value: config.tarif_per_meter, onChange: e => setConfig({ ...config, tarif_per_meter: e.target.value }), className: 'border rounded p-2 w-full' })
            ),
            el('div', null,
              el('label', { className: 'block text-xs font-semibold mb-1' }, 'Tetapkan Biaya Admin (Rp)'),
              el('input', { type: 'number', placeholder: 'Kosong', value: config.biaya_admin_default, onChange: e => setConfig({ ...config, biaya_admin_default: e.target.value }), className: 'border rounded p-2 w-full' })
            )
          ),
          el('button', { type: 'submit', className: 'bg-sky-700 text-white py-2.5 rounded-lg w-full font-semibold' }, 'Simpan Ketetapan')
      ),
      el('div', { className: 'bg-red-50 p-4 rounded-xl border border-red-200 space-y-2 text-sm' },
          el('h3', { className: 'font-bold text-red-800' }, 'Reset Catatan Pembukuan'),
          el('p', { className: 'text-xs text-red-700' }, 'Gunakan fitur ini untuk menghapus data uji coba atau memulai pembukuan dari nol.'),
          el('div', { className: 'flex flex-col sm:flex-row gap-2 pt-1' },
            el('button', { type: 'button', onClick: () => resetPembukuan('keuangan'), className: 'bg-amber-600 text-white px-3 py-2 rounded-lg text-xs font-semibold flex-1' }, 'Reset Kas, Tagihan & Honor Saja'),
            el('button', { type: 'button', onClick: () => resetPembukuan('semua'), className: 'bg-red-700 text-white px-3 py-2 rounded-lg text-xs font-semibold flex-1' }, 'Reset Semua (Termasuk Pelanggan)')
          )
        )
      )
    )
  );
}
