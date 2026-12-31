import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';

export default function App() {
  const [role, setRole] = useState(null);
  const [user, setUser] = useState(null);
  const [loginVal, setLoginVal] = useState('');
  const [loginMode, setLoginMode] = useState('warga');
  const [tab, setTab] = useState('utama');
  const [struk, setStruk] = useState(null);

  const [pelanggan, setPelanggan] = useState([]);
  const [tagihan, setTagihan] = useState([]);
  const [pengelola, setPengelola] = useState([]);
  const [honor, setHonor] = useState([]);
  const [kas, setKas] = useState([]);

  const [fPlg, setFPlg] = useState({ no_pelanggan: '', nama: '', alamat: 'Dusun III Desa Gonting Malaha', no_hp: '', meter_awal: 0, biaya_pasang_baru: 0, status_pasang: 'Lunas' });
  const [fTgh, setFTgh] = useState({ pelanggan_id: '', bulan_tahun: 'Januari 2027', meter_lalu: 0, meter_kini: 0, biaya_tambahan: 0, ket_biaya_tambahan: '' });
  const [fPgl, setFPgl] = useState({ nama: '', jabatan: '', no_hp: '', pin_akses: '' });
  const [fHnr, setFHnr] = useState({ pengelola_id: '', bulan_tahun: 'Januari 2027', jenis_honor: 'Honor Tetap', nominal_honor: 0, keterangan: '' });
  const [fKas, setFKas] = useState({ jenis: 'Pengeluaran', kategori: 'Operasional', keterangan: '', nominal: 0 });

  useEffect(() => { muatData(); }, []);

  async function muatData() {
    const [p, t, pg, h, k] = await Promise.all([
      supabase.from('pelanggan').select('*').order('no_pelanggan'),
      supabase.from('tagihan').select('*, pelanggan(nama, no_pelanggan, alamat, no_hp)').order('created_at', { ascending: false }),
      supabase.from('pengelola').select('*').order('created_at'),
      supabase.from('honor_pengelola').select('*, pengelola(nama, jabatan)').order('created_at', { ascending: false }),
      supabase.from('kas_pam').select('*').order('tanggal', { ascending: false })
    ]);
    if (p.data) setPelanggan(p.data);
    if (t.data) setTagihan(t.data);
    if (pg.data) setPengelola(pg.data);
    if (h.data) setHonor(h.data);
    if (k.data) setKas(k.data);
  }

  const rp = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);
  const masuk = kas.filter(x => x.jenis === 'Pemasukan').reduce((a, b) => a + b.nominal, 0);
  const keluar = kas.filter(x => x.jenis === 'Pengeluaran').reduce((a, b) => a + b.nominal, 0);

  const prosesLogin = (e) => {
    e.preventDefault();
    if (loginMode === 'warga') {
      const w = pelanggan.find(p => p.no_hp === loginVal.trim());
      if (!w) return alert('Nomor HP tidak terdaftar!');
      setRole('warga'); setUser(w); setTab('tagihan');
    } else {
      const a = pengelola.find(p => p.pin_akses === loginVal.trim() && p.status === 'Aktif');
      if (!a) return alert('PIN Pengelola salah!');
      setRole('admin'); setUser(a); setTab('meter');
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

  const pilihPlg = (id) => {
    const p = pelanggan.find(x => x.id === id);
    const last = tagihan.find(x => x.pelanggan_id === id);
    const m = last ? last.meter_kini : (p ? p.meter_awal : 0);
    setFTgh({ ...fTgh, pelanggan_id: id, meter_lalu: m, meter_kini: m });
  };

  const addTgh = async (e) => {
    e.preventDefault();
    if (Number(fTgh.meter_kini) < Number(fTgh.meter_lalu)) return alert('Meter kini lebih kecil dari meter lalu!');
    const { error } = await supabase.from('tagihan').insert([{ ...fTgh, meter_lalu: Number(fTgh.meter_lalu), meter_kini: Number(fTgh.meter_kini), biaya_tambahan: Number(fTgh.biaya_tambahan) }]);
    if (error) return alert(error.message);
    setFTgh({ pelanggan_id: '', bulan_tahun: 'Januari 2027', meter_lalu: 0, meter_kini: 0, biaya_tambahan: 0, ket_biaya_tambahan: '' });
    muatData(); alert('Tagihan tersimpan!');
  };

  const lunasi = async (t) => {
    await supabase.from('tagihan').update({ status_bayar: 'Lunas', tanggal_bayar: new Date().toISOString() }).eq('id', t.id);
    await supabase.from('kas_pam').insert([{ jenis: 'Pemasukan', kategori: 'Tagihan Air', keterangan: `Air ${t.bulan_tahun} - ${t.pelanggan?.nama}`, nominal: t.total_tagihan }]);
    muatData();
  };

  const addPgl = async (e) => {
    e.preventDefault();
    await supabase.from('pengelola').insert([fPgl]);
    setFPgl({ nama: '', jabatan: '', no_hp: '', pin_akses: '' });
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

  const addKas = async (e) => {
    e.preventDefault();
    await supabase.from('kas_pam').insert([{ ...fKas, nominal: Number(fKas.nominal) }]);
    setFKas({ jenis: 'Pengeluaran', kategori: 'Operasional', keterangan: '', nominal: 0 });
    muatData();
  };

  const el = React.createElement;

  if (!role) {
    return el('div', { className: 'min-h-screen flex items-center justify-center p-4 bg-sky-900' },
      el('div', { className: 'bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4' },
        el('div', { className: 'text-center' },
          el('h1', { className: 'text-xl font-bold text-sky-900' }, 'PAM "TIRTA BESTARI"'),
          el('p', { className: 'text-xs text-slate-500' }, 'Dusun III Desa Gonting Malaha, Kec. Bandar Pulau 21275')
        ),
        el('div', { className: 'flex bg-slate-100 p-1 rounded-lg text-sm' },
          el('button', { type: 'button', onClick: () => setLoginMode('warga'), className: `flex-1 py-2 rounded-md font-medium ${loginMode === 'warga' ? 'bg-white shadow text-sky-700' : ''}` }, 'Warga (No HP)'),
          el('button', { type: 'button', onClick: () => setLoginMode('admin'), className: `flex-1 py-2 rounded-md font-medium ${loginMode === 'admin' ? 'bg-white shadow text-sky-700' : ''}` }, 'Pengelola (PIN)')
        ),
        el('form', { onSubmit: prosesLogin, className: 'space-y-3' },
          el('input', { type: loginMode === 'warga' ? 'text' : 'password', required: true, value: loginVal, onChange: e => setLoginVal(e.target.value), placeholder: loginMode === 'warga' ? 'Masukkan No HP Terdaftar (081200001111)' : 'Masukkan PIN Pengelola (123456)', className: 'w-full border rounded-lg px-3 py-2.5 text-sm' }),
          el('button', { type: 'submit', className: 'w-full bg-sky-700 text-white py-2.5 rounded-lg font-semibold text-sm' }, 'Masuk Aplikasi')
        )
      )
    );
  }

  if (struk) {
    return el('div', { className: 'min-h-screen bg-slate-200 p-4 flex flex-col items-center' },
      el('div', { className: 'no-print mb-4 flex gap-2' },
        el('button', { onClick: () => window.print(), className: 'bg-sky-700 text-white px-4 py-2 rounded-lg text-sm' }, 'Cetak / Simpan PDF'),
        el('button', { onClick: () => setStruk(null), className: 'bg-slate-600 text-white px-4 py-2 rounded-lg text-sm' }, 'Kembali')
      ),
      el('div', { className: 'bg-white p-6 rounded-lg shadow max-w-md w-full border text-sm space-y-2' },
        el('div', { className: 'text-center border-b pb-3' },
          el('h2', { className: 'font-bold text-lg' }, 'PAM "TIRTA BESTARI"'),
          el('p', { className: 'text-xs text-slate-500' }, 'Dusun III Desa Gonting Malaha, Kec. Bandar Pulau 21275'),
          el('p', { className: 'font-semibold mt-1' }, 'STRUK PEMAKAIAN AIR')
        ),
        el('p', null, `No / Nama: ${struk.pelanggan?.no_pelanggan} - ${struk.pelanggan?.nama}`),
        el('p', null, `Periode: ${struk.bulan_tahun}`),
        el('p', null, `Meter: ${struk.meter_lalu} s/d ${struk.meter_kini} (${struk.pemakaian} m³)`),
        el('p', null, `Biaya Beban: ${rp(struk.biaya_beban)}`),
        el('p', null, `Pemakaian (${struk.pemakaian} m³ x Rp 3.000): ${rp(struk.pemakaian * 3000)}`),
        struk.biaya_tambahan > 0 ? el('p', { className: 'text-amber-700' }, `Biaya Tambahan (${struk.ket_biaya_tambahan}): ${rp(struk.biaya_tambahan)}`) : null,
        el('p', { className: 'font-bold text-base border-t pt-2' }, `TOTAL: ${rp(struk.total_tagihan)} (${struk.status_bayar})`)
      )
    );
  }

  const tabs = role === 'warga'
    ? [['tagihan', 'Tagihan Saya'], ['kas', 'Transparansi Kas & Biaya'], ['honor', 'Pengelola & Honor']]
    : [['meter', 'Catat Meter'], ['pelanggan', 'Pelanggan & Pasang Baru'], ['honor', 'Pengelola & Honor'], ['kas', 'Buku Kas']];

  return el('div', { className: 'min-h-screen pb-10' },
    el('header', { className: 'bg-sky-800 text-white p-4' },
      el('div', { className: 'max-w-4xl mx-auto flex justify-between items-center' },
        el('div', null,
          el('h1', { className: 'font-bold text-lg' }, 'PAM "TIRTA BESTARI"'),
          el('p', { className: 'text-xs text-sky-200' }, `Dusun III Desa Gonting Malaha • ${user.nama}`)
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
      tab === 'tagihan' && el('div', { className: 'bg-white p-4 rounded-xl border space-y-2' },
        el('h2', { className: 'font-bold' }, `Tagihan Air: ${user.nama}`),
        tagihan.filter(t => t.pelanggan_id === user.id).map(t => el('div', { key: t.id, className: 'border-b py-2 flex justify-between items-center text-sm' },
          el('div', null, el('p', { className: 'font-bold' }, `${t.bulan_tahun} (${t.pemakaian} m³)`), el('p', { className: 'text-xs text-slate-500' }, `Tambahan: ${rp(t.biaya_tambahan)} ${t.ket_biaya_tambahan || ''}`)),
          el('div', { className: 'text-right' }, el('p', { className: 'font-bold text-sky-700' }, `${rp(t.total_tagihan)} (${t.status_bayar})`), el('button', { onClick: () => setStruk(t), className: 'text-xs text-sky-700 underline' }, 'Cetak Struk'))
        ))
      ),
      tab === 'meter' && el('div', { className: 'space-y-4' },
        el('form', { onSubmit: addTgh, className: 'no-print bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h2', { className: 'font-bold' }, 'Catat Meter & Biaya Tambahan'),
          el('select', { required: true, value: fTgh.pelanggan_id, onChange: e => pilihPlg(e.target.value), className: 'border rounded p-2 w-full' }, el('option', { value: '' }, '-- Pilih Pelanggan --'), pelanggan.map(p => el('option', { key: p.id, value: p.id }, `${p.no_pelanggan} - ${p.nama}`))),
          el('input', { placeholder: 'Periode (Januari 2027)', required: true, value: fTgh.bulan_tahun, onChange: e => setFTgh({ ...fTgh, bulan_tahun: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('div', { className: 'grid grid-cols-2 gap-2' },
            el('input', { type: 'number', placeholder: 'Meter Lalu', required: true, value: fTgh.meter_lalu, onChange: e => setFTgh({ ...fTgh, meter_lalu: e.target.value }), className: 'border rounded p-2 bg-slate-50' }),
            el('input', { type: 'number', placeholder: 'Meter Kini', required: true, value: fTgh.meter_kini, onChange: e => setFTgh({ ...fTgh, meter_kini: e.target.value }), className: 'border rounded p-2' })
          ),
          el('input', { type: 'number', placeholder: 'Biaya Tambahan Rp (Opsional)', value: fTgh.biaya_tambahan || '', onChange: e => setFTgh({ ...fTgh, biaya_tambahan: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('input', { placeholder: 'Keterangan biaya tambahan', value: fTgh.ket_biaya_tambahan, onChange: e => setFTgh({ ...fTgh, ket_biaya_tambahan: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('button', { type: 'submit', className: 'bg-sky-700 text-white px-4 py-2 rounded w-full font-semibold' }, 'Simpan Tagihan')
        ),
        el('div', { className: 'bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h2', { className: 'font-bold' }, 'Daftar Tagihan'),
          tagihan.map(t => el('div', { key: t.id, className: 'border-b py-2 flex justify-between items-center' },
            el('div', null, el('p', { className: 'font-bold' }, `${t.pelanggan?.no_pelanggan} - ${t.pelanggan?.nama} (${t.bulan_tahun})`), el('p', { className: 'text-xs text-slate-500' }, `${t.pemakaian} m³ | Tambahan: ${rp(t.biaya_tambahan)} ${t.ket_biaya_tambahan || ''}`)),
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
          pelanggan.map(p => el('div', { key: p.id, className: 'border-b py-2 flex justify-between' },
            el('div', null, el('p', { className: 'font-bold' }, `${p.no_pelanggan} - ${p.nama}`), el('p', { className: 'text-xs text-slate-500' }, `HP: ${p.no_hp} • Meter Awal: ${p.meter_awal}`)),
            el('p', { className: 'text-xs font-medium' }, `Pasang: ${rp(p.biaya_pasang_baru)} (${p.status_pasang})`)
          ))
        )
      ),
      tab === 'honor' && el('div', { className: 'space-y-4' },
        role === 'admin' && el('div', { className: 'no-print grid md:grid-cols-2 gap-4 text-sm' },
          el('form', { onSubmit: addPgl, className: 'bg-white p-4 rounded-xl border space-y-2' },
            el('h3', { className: 'font-bold' }, 'Tambah Pengelola'),
            el('input', { placeholder: 'Nama', required: true, value: fPgl.nama, onChange: e => setFPgl({ ...fPgl, nama: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('input', { placeholder: 'Jabatan', required: true, value: fPgl.jabatan, onChange: e => setFPgl({ ...fPgl, jabatan: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('input', { placeholder: 'PIN Login', required: true, value: fPgl.pin_akses, onChange: e => setFPgl({ ...fPgl, pin_akses: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('button', { type: 'submit', className: 'bg-sky-700 text-white py-2 rounded w-full' }, 'Simpan Pengelola')
          ),
          el('form', { onSubmit: addHnr, className: 'bg-white p-4 rounded-xl border space-y-2' },
            el('h3', { className: 'font-bold' }, 'Catat Honor Tetap / Tambahan'),
            el('select', { required: true, value: fHnr.pengelola_id, onChange: e => setFHnr({ ...fHnr, pengelola_id: e.target.value }), className: 'border rounded p-2 w-full' }, el('option', { value: '' }, '-- Pilih Pengelola --'), pengelola.map(p => el('option', { key: p.id, value: p.id }, `${p.nama} (${p.jabatan})`))),
            el('select', { value: fHnr.jenis_honor, onChange: e => setFHnr({ ...fHnr, jenis_honor: e.target.value }), className: 'border rounded p-2 w-full' }, el('option', { value: 'Honor Tetap' }, 'Honor Tetap'), el('option', { value: 'Honor Tambahan' }, 'Honor Tambahan')),
            el('input', { placeholder: 'Periode', value: fHnr.bulan_tahun, onChange: e => setFHnr({ ...fHnr, bulan_tahun: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('input', { type: 'number', placeholder: 'Nominal Honor Rp', required: true, value: fHnr.nominal_honor || '', onChange: e => setFHnr({ ...fHnr, nominal_honor: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('input', { placeholder: 'Keterangan pekerjaan', value: fHnr.keterangan, onChange: e => setFHnr({ ...fHnr, keterangan: e.target.value }), className: 'border rounded p-2 w-full' }),
            el('button', { type: 'submit', className: 'bg-emerald-700 text-white py-2 rounded w-full' }, 'Simpan Honor')
          )
        ),
        el('div', { className: 'bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h2', { className: 'font-bold' }, 'Daftar Pengelola & Transparansi Honor'),
          pengelola.map(p => el('p', { key: p.id, className: 'text-xs' }, `• ${p.nama} (${p.jabatan})`)),
          el('hr', { className: 'my-2' }),
          honor.map(h => el('div', { key: h.id, className: 'border-b py-2 flex justify-between' },
            el('div', null, el('p', { className: 'font-bold' }, `${h.pengelola?.nama} - ${h.jenis_honor} (${h.bulan_tahun})`), el('p', { className: 'text-xs text-slate-500' }, h.keterangan || '-')),
            el('p', { className: 'font-bold' }, rp(h.nominal_honor))
          ))
        )
      ),
      tab === 'kas' && el('div', { className: 'space-y-4' },
        role === 'admin' && el('form', { onSubmit: addKas, className: 'no-print bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h2', { className: 'font-bold' }, 'Catat Transaksi Kas'),
          el('select', { value: fKas.jenis, onChange: e => setFKas({ ...fKas, jenis: e.target.value }), className: 'border rounded p-2 w-full' }, el('option', { value: 'Pengeluaran' }, 'Pengeluaran'), el('option', { value: 'Pemasukan' }, 'Pemasukan')),
          el('input', { placeholder: 'Keterangan', required: true, value: fKas.keterangan, onChange: e => setFKas({ ...fKas, keterangan: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('input', { type: 'number', placeholder: 'Nominal Rp', required: true, value: fKas.nominal || '', onChange: e => setFKas({ ...fKas, nominal: e.target.value }), className: 'border rounded p-2 w-full' }),
          el('button', { type: 'submit', className: 'bg-sky-700 text-white py-2 rounded w-full' }, 'Simpan Kas')
        ),
        el('div', { className: 'bg-white p-4 rounded-xl border space-y-2 text-sm' },
          el('h2', { className: 'font-bold' }, 'Transparansi Buku Kas PAM Tirta Bestari'),
          kas.map(k => el('div', { key: k.id, className: 'border-b py-2 flex justify-between' },
            el('div', null, el('p', { className: 'font-medium' }, k.keterangan), el('p', { className: 'text-xs text-slate-500' }, `${k.tanggal} • ${k.kategori}`)),
            el('p', { className: `font-bold ${k.jenis === 'Pemasukan' ? 'text-emerald-600' : 'text-red-600'}` }, `${k.jenis === 'Pemasukan' ? '+' : '-'} ${rp(k.nominal)}`)
          ))
        )
      )
    )
  );
}
