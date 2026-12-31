import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import { Droplets, Printer, LogOut } from 'lucide-react';

export default function App() {
  const [role, setRole] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [loginInput, setLoginInput] = useState('');
  const [loginType, setLoginType] = useState('warga');
  const [errorMsg, setErrorMsg] = useState('');
  const [activeTab, setActiveTab] = useState('tagihan');

  const [pelanggan, setPelanggan] = useState([]);
  const [tagihan, setTagihan] = useState([]);
  const [pengelola, setPengelola] = useState([]);
  const [honor, setHonor] = useState([]);
  const [kas, setKas] = useState([]);
  const [selectedStruk, setSelectedStruk] = useState(null);

  const [formPelanggan, setFormPelanggan] = useState({ no_pelanggan: '', nama: '', alamat: 'Dusun III Desa Gonting Malaha', no_hp: '', meter_awal: 0, biaya_pasang_baru: 0, status_pasang: 'Lunas' });
  const [formTagihan, setFormTagihan] = useState({ pelanggan_id: '', bulan_tahun: 'Januari 2027', meter_lalu: 0, meter_kini: 0, biaya_tambahan: 0, ket_biaya_tambahan: '' });
  const [formPengelola, setFormPengelola] = useState({ nama: '', jabatan: '', no_hp: '', pin_akses: '' });
  const [formHonor, setFormHonor] = useState({ pengelola_id: '', bulan_tahun: 'Januari 2027', jenis_honor: 'Honor Tetap', nominal_honor: 0, keterangan: '' });
  const [formKas, setFormKas] = useState({ jenis: 'Pengeluaran', kategori: 'Operasional', keterangan: '', nominal: 0 });

  useEffect(() => { fetchAllData(); }, []);

  async function fetchAllData() {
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

  const handleLogin = (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (loginType === 'warga') {
      const found = pelanggan.find(p => p.no_hp === loginInput.trim());
      if (found) { setRole('warga'); setCurrentUser(found); setActiveTab('tagihan_saya'); }
      else setErrorMsg('Nomor HP tidak terdaftar sebagai pelanggan PAM Tirta Bestari.');
    } else {
      const found = pengelola.find(p => p.pin_akses === loginInput.trim() && p.status === 'Aktif');
      if (found) { setRole('admin'); setCurrentUser(found); setActiveTab('catat_meter'); }
      else setErrorMsg('PIN Pengelola tidak valid.');
    }
  };

  const tambahPelanggan = async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('pelanggan').insert([formPelanggan]);
    if (!error) {
      if (Number(formPelanggan.biaya_pasang_baru) > 0) {
        await supabase.from('kas_pam').insert([{ jenis: 'Pemasukan', kategori: 'Pasang Baru', keterangan: `Pasang baru: ${formPelanggan.nama} (${formPelanggan.no_pelanggan}) - ${formPelanggan.status_pasang}`, nominal: Number(formPelanggan.biaya_pasang_baru) }]);
      }
      setFormPelanggan({ no_pelanggan: '', nama: '', alamat: 'Dusun III Desa Gonting Malaha', no_hp: '', meter_awal: 0, biaya_pasang_baru: 0, status_pasang: 'Lunas' });
      fetchAllData(); alert('Pelanggan baru tersimpan!');
    } else alert('Gagal: ' + error.message);
  };

  const pilihPelangganMeter = (id) => {
    const plg = pelanggan.find(p => p.id === id);
    const last = tagihan.find(t => t.pelanggan_id === id);
    const mLalu = last ? last.meter_kini : (plg ? plg.meter_awal : 0);
    setFormTagihan({ ...formTagihan, pelanggan_id: id, meter_lalu: mLalu, meter_kini: mLalu });
  };

  const simpanTagihan = async (e) => {
    e.preventDefault();
    if (Number(formTagihan.meter_kini) < Number(formTagihan.meter_lalu)) return alert('Meter kini tidak boleh lebih kecil dari meter lalu!');
    const { error } = await supabase.from('tagihan').insert([{ ...formTagihan, meter_lalu: Number(formTagihan.meter_lalu), meter_kini: Number(formTagihan.meter_kini), biaya_tambahan: Number(formTagihan.biaya_tambahan) }]);
    if (!error) {
      setFormTagihan({ pelanggan_id: '', bulan_tahun: 'Januari 2027', meter_lalu: 0, meter_kini: 0, biaya_tambahan: 0, ket_biaya_tambahan: '' });
      fetchAllData(); alert('Tagihan tersimpan!');
    } else alert('Gagal: ' + error.message);
  };

  const lunasiTagihan = async (item) => {
    await supabase.from('tagihan').update({ status_bayar: 'Lunas', tanggal_bayar: new Date().toISOString() }).eq('id', item.id);
    await supabase.from('kas_pam').insert([{ jenis: 'Pemasukan', kategori: 'Tagihan Air', keterangan: `Bayar Air ${item.bulan_tahun} - ${item.pelanggan?.nama}`, nominal: item.total_tagihan }]);
    fetchAllData();
  };

  const tambahPengelola = async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('pengelola').insert([formPengelola]);
    if (!error) { setFormPengelola({ nama: '', jabatan: '', no_hp: '', pin_akses: '' }); fetchAllData(); }
  };

  const simpanHonor = async (e) => {
    e.preventDefault();
    const pg = pengelola.find(p => p.id === formHonor.pengelola_id);
    const { error } = await supabase.from('honor_pengelola').insert([{ ...formHonor, nominal_honor: Number(formHonor.nominal_honor) }]);
    if (!error) {
      await supabase.from('kas_pam').insert([{ jenis: 'Pengeluaran', kategori: formHonor.jenis_honor, keterangan: `${formHonor.jenis_honor} (${formHonor.bulan_tahun}) - ${pg?.nama}: ${formHonor.keterangan}`, nominal: Number(formHonor.nominal_honor) }]);
      setFormHonor({ pengelola_id: '', bulan_tahun: 'Januari 2027', jenis_honor: 'Honor Tetap', nominal_honor: 0, keterangan: '' });
      fetchAllData(); alert('Honor tersimpan!');
    }
  };

  const simpanKasManual = async (e) => {
    e.preventDefault();
    await supabase.from('kas_pam').insert([{ ...formKas, nominal: Number(formKas.nominal) }]);
    setFormKas({ jenis: 'Pengeluaran', kategori: 'Operasional', keterangan: '', nominal: 0 });
    fetchAllData();
  };

  const totalMasuk = kas.filter(k => k.jenis === 'Pemasukan').reduce((a, b) => a + b.nominal, 0);
  const totalKeluar = kas.filter(k => k.jenis === 'Pengeluaran').reduce((a, b) => a + b.nominal, 0);
  const rp = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);
  if (!role) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-sky-700 to-cyan-900">
        <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
          <div className="text-center mb-6">
            <div className="inline-flex p-3 bg-sky-100 text-sky-700 rounded-full mb-2"><Droplets size={32} /></div>
            <h1 className="text-xl font-bold text-slate-900">PAM "TIRTA BESTARI"</h1>
            <p className="text-xs text-slate-500">Dusun III Desa Gonting Malaha, Kec. Bandar Pulau (21275)</p>
          </div>
          <div className="flex rounded-lg bg-slate-100 p-1 mb-4">
            <button type="button" onClick={() => setLoginType('warga')} className={`flex-1 py-2 text-sm font-medium rounded-md ${loginType === 'warga' ? 'bg-white shadow text-sky-700' : 'text-slate-600'}`}>Warga Pelanggan</button>
            <button type="button" onClick={() => setLoginType('admin')} className={`flex-1 py-2 text-sm font-medium rounded-md ${loginType === 'admin' ? 'bg-white shadow text-sky-700' : 'text-slate-600'}`}>Pengelola / Admin</button>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">{loginType === 'warga' ? 'Masukkan Nomor HP Terdaftar' : 'Masukkan PIN Akses Pengelola'}</label>
              <input type={loginType === 'warga' ? 'text' : 'password'} required value={loginInput} onChange={e => setLoginInput(e.target.value)} placeholder={loginType === 'warga' ? 'Contoh: 081200001111' : 'Contoh: 123456'} className="w-full border rounded-lg px-3 py-2.5" />
            </div>
            {errorMsg && <p className="text-red-600 text-xs">{errorMsg}</p>}
            <button type="submit" className="w-full bg-sky-700 hover:bg-sky-800 text-white font-semibold py-2.5 rounded-lg">Masuk Aplikasi</button>
          </form>
        </div>
      </div>
    );
  }

  if (selectedStruk) {
    return (
      <div className="min-h-screen bg-slate-200 p-4 flex flex-col items-center">
        <div className="no-print mb-4 flex gap-2">
          <button onClick={() => window.print()} className="bg-sky-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"><Printer size={18}/> Cetak / PDF</button>
          <button onClick={() => setSelectedStruk(null)} className="bg-slate-600 text-white px-4 py-2 rounded-lg">Kembali</button>
        </div>
        <div className="bg-white p-6 rounded-lg shadow max-w-md w-full border text-sm space-y-2">
          <div className="text-center border-b pb-3 mb-3">
            <h2 className="font-bold text-lg">PAM "TIRTA BESTARI"</h2>
            <p className="text-xs text-slate-500">Dusun III Desa Gonting Malaha, Kec. Bandar Pulau 21275</p>
            <p className="font-semibold mt-1">STRUK TAGIHAN AIR</p>
          </div>
          <div className="flex justify-between"><span>No. Pelanggan:</span><b>{selectedStruk.pelanggan?.no_pelanggan}</b></div>
          <div className="flex justify-between"><span>Nama:</span><b>{selectedStruk.pelanggan?.nama}</b></div>
          <div className="flex justify-between"><span>Periode:</span><b>{selectedStruk.bulan_tahun}</b></div>
          <div className="flex justify-between"><span>Meter:</span><span>{selectedStruk.meter_lalu} - {selectedStruk.meter_kini} ({selectedStruk.pemakaian} m³)</span></div>
          <hr />
          <div className="flex justify-between"><span>Biaya Beban:</span><span>{rp(selectedStruk.biaya_beban)}</span></div>
          <div className="flex justify-between"><span>Pemakaian ({selectedStruk.pemakaian} m³ × 3.000):</span><span>{rp(selectedStruk.pemakaian * 3000)}</span></div>
          {selectedStruk.biaya_tambahan > 0 && <div className="flex justify-between text-amber-700"><span>Tambahan ({selectedStruk.ket_biaya_tambahan}):</span><span>{rp(selectedStruk.biaya_tambahan)}</span></div>}
          <hr />
          <div className="flex justify-between text-base font-bold"><span>TOTAL BAYAR:</span><span>{rp(selectedStruk.total_tagihan)}</span></div>
          <div className="flex justify-between"><span>Status:</span><b>{selectedStruk.status_bayar}</b></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-10">
      <header className="bg-sky-800 text-white p-4 shadow">
        <div className="max-w-5xl mx-auto flex flex-wrap justify-between items-center gap-2">
          <div>
            <h1 className="font-bold text-lg flex items-center gap-2"><Droplets size={20}/> PAM "TIRTA BESTARI"</h1>
            <p className="text-xs text-sky-200">Dusun III Desa Gonting Malaha • {role === 'admin' ? `Pengelola: ${currentUser.nama}` : `Warga: ${currentUser.nama} (${currentUser.no_pelanggan})`}</p>
          </div>
          <div className="no-print flex gap-2">
            <button onClick={() => window.print()} className="bg-sky-700 px-3 py-1.5 rounded text-xs flex items-center gap-1"><Printer size={14}/> Cetak</button>
            <button onClick={() => { setRole(null); setCurrentUser(null); setLoginInput(''); }} className="bg-red-600 px-3 py-1.5 rounded text-xs flex items-center gap-1"><LogOut size={14}/> Keluar</button>
          </div>
        </div>
      </header>

      <nav className="no-print bg-white border-b sticky top-0 z-10 overflow-x-auto">
        <div className="max-w-5xl mx-auto flex text-sm font-medium">
          {role === 'warga' ? (
            <>
              <button onClick={() => setActiveTab('tagihan_saya')} className={`px-4 py-3 border-b-2 whitespace-nowrap ${activeTab === 'tagihan_saya' ? 'border-sky-700 text-sky-700' : 'border-transparent'}`}>Tagihan Saya</button>
              <button onClick={() => setActiveTab('transparansi_kas')} className={`px-4 py-3 border-b-2 whitespace-nowrap ${activeTab === 'transparansi_kas' ? 'border-sky-700 text-sky-700' : 'border-transparent'}`}>Transparansi Kas & Biaya</button>
              <button onClick={() => setActiveTab('transparansi_honor')} className={`px-4 py-3 border-b-2 whitespace-nowrap ${activeTab === 'transparansi_honor' ? 'border-sky-700 text-sky-700' : 'border-transparent'}`}>Pengelola & Honor</button>
            </>
          ) : (
            <>
              <button onClick={() => setActiveTab('catat_meter')} className={`px-4 py-3 border-b-2 whitespace-nowrap ${activeTab === 'catat_meter' ? 'border-sky-700 text-sky-700' : 'border-transparent'}`}>Catat Meter & Tagihan</button>
              <button onClick={() => setActiveTab('pelanggan')} className={`px-4 py-3 border-b-2 whitespace-nowrap ${activeTab === 'pelanggan' ? 'border-sky-700 text-sky-700' : 'border-transparent'}`}>Pelanggan & Pasang Baru</button>
              <button onClick={() => setActiveTab('pengelola_honor')} className={`px-4 py-3 border-b-2 whitespace-nowrap ${activeTab === 'pengelola_honor' ? 'border-sky-700 text-sky-700' : 'border-transparent'}`}>Pengelola & Honor</button>
              <button onClick={() => setActiveTab('kas')} className={`px-4 py-3 border-b-2 whitespace-nowrap ${activeTab === 'kas' ? 'border-sky-700 text-sky-700' : 'border-transparent'}`}>Buku Kas</button>
            </>
          )}
        </div>
      </nav>

      <main className="max-w-5xl mx-auto p-4 space-y-6">
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white p-3 rounded-xl border shadow-sm"><p className="text-xs text-slate-500">Total Pemasukan</p><p className="font-bold text-emerald-600">{rp(totalMasuk)}</p></div>
          <div className="bg-white p-3 rounded-xl border shadow-sm"><p className="text-xs text-slate-500">Total Pengeluaran</p><p className="font-bold text-red-600">{rp(totalKeluar)}</p></div>
          <div className="bg-white p-3 rounded-xl border shadow-sm"><p className="text-xs text-slate-500">Saldo Kas PAM</p><p className="font-bold text-sky-700">{rp(totalMasuk - totalKeluar)}</p></div>
        </div>

        {role === 'warga' && activeTab === 'tagihan_saya' && (
          <div className="bg-white rounded-xl border p-4 overflow-x-auto">
            <h2 className="font-bold mb-3">Riwayat Tagihan Air: {currentUser.nama}</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-100"><tr><th className="p-2">Periode</th><th className="p-2">Meter</th><th className="p-2">Pakai</th><th className="p-2">Tambahan</th><th className="p-2">Total</th><th className="p-2">Status</th><th className="p-2">Struk</th></tr></thead>
              <tbody>
                {tagihan.filter(t => t.pelanggan_id === currentUser.id).map(t => (
                  <tr key={t.id} className="border-b">
                    <td className="p-2">{t.bulan_tahun}</td><td className="p-2">{t.meter_lalu} - {t.meter_kini}</td><td className="p-2">{t.pemakaian} m³</td>
                    <td className="p-2">{t.biaya_tambahan > 0 ? `${rp(t.biaya_tambahan)} (${t.ket_biaya_tambahan})` : '-'}</td>
                    <td className="p-2 font-bold">{rp(t.total_tagihan)}</td><td className="p-2">{t.status_bayar}</td>
                    <td className="p-2"><button onClick={() => setSelectedStruk(t)} className="text-sky-700 underline">Cetak</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(activeTab === 'transparansi_kas' || activeTab === 'kas') && (
          <div className="space-y-4">
            {role === 'admin' && (
              <form onSubmit={simpanKasManual} className="no-print bg-white p-4 rounded-xl border grid md:grid-cols-4 gap-3">
                <select value={formKas.jenis} onChange={e => setFormKas({...formKas, jenis: e.target.value})} className="border rounded p-2 text-sm"><option value="Pengeluaran">Pengeluaran</option><option value="Pemasukan">Pemasukan</option></select>
<form onSubmit={simpanKasManual} className="no-print bg-white p-4 rounded-xl border grid md:grid-cols-4 gap-3">
                <select value={formKas.jenis} onChange={e => setFormKas({...formKas, jenis: e.target.value})} className="border rounded p-2 text-sm">
                  <option value="Pengeluaran">Pengeluaran</option>
                  <option value="Pemasukan">Pemasukan</option>
                </select>
                <input placeholder="Keterangan transaksi..." required value={formKas.keterangan} onChange={e => setFormKas({...formKas, keterangan: e.target.value})} className="border rounded p-2 text-sm md:col-span-2" />
                <div className="flex gap-2">
                  <input type="number" placeholder="Nominal Rp" required value={formKas.nominal || ''} onChange={e => setFormKas({...formKas, nominal: e.target.value})} className="border rounded p-2 text-sm w-full" />
                  <button type="submit" className="bg-sky-700 text-white px-4 rounded text-sm">Simpan</button>
                </div>
              </form>
            )}
            <div className="bg-white rounded-xl border p-4 space-y-2">
              <h2 className="font-bold mb-2">Buku Kas & Biaya Tambahan PAM Tirta Bestari</h2>
              {kas.map(k => (
                <div key={k.id} className="border-b py-2 flex justify-between items-center text-sm">
                  <div>
                    <p className="font-medium">{k.keterangan}</p>
                    <p className="text-xs text-slate-500">{k.tanggal} • {k.kategori}</p>
                  </div>
                  <p className={`font-bold ${k.jenis === 'Pemasukan' ? 'text-emerald-600' : 'text-red-600'}`}>
                    {k.jenis === 'Pemasukan' ? '+' : '-'} {rp(k.nominal)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {(activeTab === 'transparansi_honor' || activeTab === 'pengelola_honor') && (
          <div className="space-y-4">
            {role === 'admin' && (
              <div className="no-print grid md:grid-cols-2 gap-4">
                <form onSubmit={tambahPengelola} className="bg-white p-4 rounded-xl border space-y-3">
                  <h3 className="font-bold text-sm">Tambah Pengelola</h3>
                  <input placeholder="Nama Pengelola" required value={formPengelola.nama} onChange={e => setFormPengelola({...formPengelola, nama: e.target.value})} className="border rounded p-2 text-sm w-full" />
                  <input placeholder="Jabatan" required value={formPengelola.jabatan} onChange={e => setFormPengelola({...formPengelola, jabatan: e.target.value})} className="border rounded p-2 text-sm w-full" />
                  <div className="grid grid-cols-2 gap-2">
                    <input placeholder="No HP" value={formPengelola.no_hp} onChange={e => setFormPengelola({...formPengelola, no_hp: e.target.value})} className="border rounded p-2 text-sm" />
                    <input placeholder="PIN Login" required value={formPengelola.pin_akses} onChange={e => setFormPengelola({...formPengelola, pin_akses: e.target.value})} className="border rounded p-2 text-sm" />
                  </div>
                  <button type="submit" className="bg-sky-700 text-white px-4 py-2 rounded text-sm w-full">Simpan Pengelola</button>
                </form>
                <form onSubmit={simpanHonor} className="bg-white p-4 rounded-xl border space-y-3">
                  <h3 className="font-bold text-sm">Catat Honor Tetap / Tambahan</h3>
                  <select required value={formHonor.pengelola_id} onChange={e => setFormHonor({...formHonor, pengelola_id: e.target.value})} className="border rounded p-2 text-sm w-full">
                    <option value="">-- Pilih Pengelola --</option>
                    {pengelola.map(p => <option key={p.id} value={p.id}>{p.nama} ({p.jabatan})</option>)}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select value={formHonor.jenis_honor} onChange={e => setFormHonor({...formHonor, jenis_honor: e.target.value})} className="border rounded p-2 text-sm">
                      <option value="Honor Tetap">Honor Tetap</option>
                      <option value="Honor Tambahan">Honor Tambahan</option>
                    </select>
                    <input placeholder="Periode" value={formHonor.bulan_tahun} onChange={e => setFormHonor({...formHonor, bulan_tahun: e.target.value})} className="border rounded p-2 text-sm" />
                  </div>
                  <input type="number" placeholder="Nominal Honor (Rp)" required value={formHonor.nominal_honor || ''} onChange={e => setFormHonor({...formHonor, nominal_honor: e.target.value})} className="border rounded p-2 text-sm w-full" />
                  <input placeholder="Keterangan pekerjaan" value={formHonor.keterangan} onChange={e => setFormHonor({...formHonor, keterangan: e.target.value})} className="border rounded p-2 text-sm w-full" />
                  <button type="submit" className="bg-emerald-700 text-white px-4 py-2 rounded text-sm w-full">Simpan Honor</button>
                </form>
              </div>
            )}
            <div className="bg-white rounded-xl border p-4 space-y-3">
              <h2 className="font-bold">Susunan Pengelola PAM Tirta Bestari</h2>
              <div className="grid sm:grid-cols-2 gap-2 text-sm">
                {pengelola.map(p => <div key={p.id} className="border p-2.5 rounded-lg"><b>{p.nama}</b> — {p.jabatan}</div>)}
              </div>
              <h2 className="font-bold pt-3">Transparansi Penyaluran Honor Tetap & Tambahan</h2>
              {honor.map(h => (
                <div key={h.id} className="border-b py-2 flex justify-between items-center text-sm">
                  <div>
                    <p className="font-medium">{h.pengelola?.nama} • {h.jenis_honor} ({h.bulan_tahun})</p>
                    <p className="text-xs text-slate-500">{h.keterangan || '-'}</p>
                  </div>
                  <p className="font-bold text-slate-800">{rp(h.nominal_honor)}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {role === 'admin' && activeTab === 'catat_meter' && (
          <div className="space-y-4">
            <form onSubmit={simpanTagihan} className="no-print bg-white p-4 rounded-xl border space-y-3">
              <h2 className="font-bold text-sm">Input Catat Meter & Biaya Tambahan Pelanggan</h2>
              <div className="grid md:grid-cols-3 gap-3">
                <select required value={formTagihan.pelanggan_id} onChange={e => pilihPelangganMeter(e.target.value)} className="border rounded p-2 text-sm">
                  <option value="">-- Pilih Pelanggan --</option>
                  {pelanggan.map(p => <option key={p.id} value={p.id}>{p.no_pelanggan} - {p.nama}</option>)}
                </select>
                <input placeholder="Periode (Januari 2027)" required value={formTagihan.bulan_tahun} onChange={e => setFormTagihan({...formTagihan, bulan_tahun: e.target.value})} className="border rounded p-2 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" placeholder="Meter Lalu" required value={formTagihan.meter_lalu} onChange={e => setFormTagihan({...formTagihan, meter_lalu: e.target.value})} className="border rounded p-2 text-sm bg-slate-50" />
                  <input type="number" placeholder="Meter Kini" required value={formTagihan.meter_kini} onChange={e => setFormTagihan({...formTagihan, meter_kini: e.target.value})} className="border rounded p-2 text-sm" />
                </div>
              </div>
              <div className="grid md:grid-cols-3 gap-3">
                <input type="number" placeholder="Biaya Tambahan Rp (Opsional)" value={formTagihan.biaya_tambahan || ''} onChange={e => setFormTagihan({...formTagihan, biaya_tambahan: e.target.value})} className="border rounded p-2 text-sm" />
                <input placeholder="Keterangan biaya tambahan" value={formTagihan.ket_biaya_tambahan} onChange={e => setFormTagihan({...formTagihan, ket_biaya_tambahan: e.target.value})} className="border rounded p-2 text-sm md:col-span-2" />
              </div>
              <button type="submit" className="bg-sky-700 text-white px-4 py-2 rounded text-sm">Simpan Tagihan</button>
            </form>
            <div className="bg-white rounded-xl border p-4 space-y-2">
              <h2 className="font-bold mb-2">Daftar Tagihan Pelanggan</h2>
              {tagihan.map(t => (
                <div key={t.id} className="border-b py-2 flex flex-wrap justify-between items-center gap-2 text-sm">
                  <div>
                    <p className="font-bold">{t.pelanggan?.no_pelanggan} - {t.pelanggan?.nama} ({t.bulan_tahun})</p>
                    <p className="text-xs text-slate-500">Pakai: {t.pemakaian} m³ {t.biaya_tambahan > 0 ? `| Tambahan: ${rp(t.biaya_tambahan)} (${t.ket_biaya_tambahan})` : ''}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{rp(t.total_tagihan)}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-100">{t.status_bayar}</span>
                    {t.status_bayar !== 'Lunas' && <button onClick={() => lunasiTagihan(t)} className="bg-emerald-600 text-white px-2 py-1 rounded text-xs">Lunasi</button>}
                    <button onClick={() => setSelectedStruk(t)} className="text-sky-700 underline text-xs">Struk</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
{role === 'admin' && activeTab === 'pelanggan' && (
          <div className="space-y-4">
            <form onSubmit={tambahPelanggan} className="no-print bg-white p-4 rounded-xl border grid md:grid-cols-3 gap-3">
              <h2 className="font-bold text-sm md:col-span-3">Tambah Pelanggan & Biaya Pasang Baru Manual</h2>
              <input placeholder="No Pelanggan (TB-002)" required value={formPelanggan.no_pelanggan} onChange={e => setFormPelanggan({...formPelanggan, no_pelanggan: e.target.value})} className="border rounded p-2 text-sm" />
              <input placeholder="Nama Lengkap Warga" required value={formPelanggan.nama} onChange={e => setFormPelanggan({...formPelanggan, nama: e.target.value})} className="border rounded p-2 text-sm" />
              <input placeholder="No HP (Untuk Login Warga)" required value={formPelanggan.no_hp} onChange={e => setFormPelanggan({...formPelanggan, no_hp: e.target.value})} className="border rounded p-2 text-sm" />
              <input type="number" placeholder="Angka Meter Awal" value={formPelanggan.meter_awal || ''} onChange={e => setFormPelanggan({...formPelanggan, meter_awal: e.target.value})} className="border rounded p-2 text-sm" />
              <input type="number" placeholder="Biaya Pasang Baru (Rp)" value={formPelanggan.biaya_pasang_baru || ''} onChange={e => setFormPelanggan({...formPelanggan, biaya_pasang_baru: e.target.value})} className="border rounded p-2 text-sm" />
              <select value={formPelanggan.status_pasang} onChange={e => setFormPelanggan({...formPelanggan, status_pasang: e.target.value})} className="border rounded p-2 text-sm">
                <option value="Lunas">Biaya Pasang: Lunas</option>
                <option value="Cicil">Biaya Pasang: Cicil</option>
              </select>
              <button type="submit" className="bg-sky-700 text-white px-4 py-2 rounded text-sm md:col-span-3">Simpan Pelanggan Baru</button>
            </form>
            <div className="bg-white rounded-xl border p-4 space-y-2">
              <h2 className="font-bold mb-2">Daftar Pelanggan Aktif ({pelanggan.length} Rumah)</h2>
              {pelanggan.map(p => (
                <div key={p.id} className="border-b py-2 flex justify-between items-center text-sm">
                  <div>
                    <p className="font-bold">{p.no_pelanggan} - {p.nama}</p>
                    <p className="text-xs text-slate-500">HP: {p.no_hp} • Meter Awal: {p.meter_awal}</p>
                  </div>
                  <p className="text-xs font-medium">Pasang Baru: {rp(p.biaya_pasang_baru)} ({p.status_pasang})</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
