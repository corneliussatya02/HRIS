import Card from "../components/Card";
import "./Dashboard.css";

const KONDITE_RECORDS = [
  {
    id: 1,
    nama: "Maria Pratiwi, A.Md.Farm",
    nik: "NIK: 201911.119",
    unit: "Instalasi Farmasi",
    catatan: "Evaluasi Kinerja & Kedisiplinan",
    status: "Selesai",
    statusType: "light",
  },
  {
    id: 2,
    nama: "Ns. Agus Wicaksono, S.Kep",
    nik: "NIK: 202102.342",
    unit: "ICU Sentral",
    catatan: "Verifikasi Etik & Komite Keperawatan",
    status: "Terverifikasi",
    statusType: "primary",
  },
];

export default function Kondite() {
  return (
    <>
      <div className="rspr-page-title">
        <h1>Kondite Karyawan</h1>
        <p>
          Pemantauan evaluasi perilaku, kedisiplinan, dan catatan kondite
          pegawai
        </p>
      </div>

      <Card>
        <div className="rspr-card-head">
          <div>
            <h2>Catatan Kondite</h2>
            <p>Rekapitulasi evaluasi kondite unit pelayanan</p>
          </div>
        </div>

        <div className="rspr-activity-table">
          {KONDITE_RECORDS.map((item) => (
            <div key={item.id} className="rspr-activity-row">
              <div className="rspr-col-person">
                <strong>{item.nama}</strong>
                <span>{item.nik}</span>
              </div>
              <div className="rspr-col-unit">{item.unit}</div>
              <div className="rspr-col-action">{item.catatan}</div>
              <div className="rspr-col-status">
                <span className={`rspr-badge status-${item.statusType}`}>
                  {item.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
