import React, { useEffect, useState } from "react";
import type { UrnaSealingDigestItem } from "../types";
import { urnaIntegrityApi } from "./service";
import styles from "./urna-integrity.module.css";

export const UrnaSealingDigestsPage: React.FC = () => {
  const [digests, setDigests] = useState<UrnaSealingDigestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [formData, setFormData] = useState({
    packageVersion: "V2026.1.0",
    softwareName: "VOTA",
    expectedHash: "",
    ceremonyDate: new Date().toISOString().split("T")[0],
    sealedBy: "Tribunal Superior Eleitoral - STI",
    certificateInfo: "Certificado Raiz ICP-Brasil TSE-2026",
  });

  const loadData = () => {
    setLoading(true);
    urnaIntegrityApi
      .listSealingDigests()
      .then(setDigests)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.packageVersion || !formData.softwareName || !formData.expectedHash) {
      alert("Preencha todos os campos obrigatórios.");
      return;
    }
    try {
      await urnaIntegrityApi.createSealingDigest(formData);
      setCreating(false);
      setFormData({ ...formData, expectedHash: "" });
      loadData();
    } catch (err: any) {
      alert(err.message || "Erro ao registrar hash de lacração.");
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Hashes Oficiais da Cerimônia de Lacração</h1>
          <p className={styles.subtitle}>
            Resumos criptográficos (SHA-512) assinados dos sistemas de votação oficiais.
          </p>
        </div>
        <div>
          <button
            onClick={() => setCreating(!creating)}
            style={{
              padding: "0.5rem 1rem",
              background: "#0284c7",
              color: "#fff",
              border: "none",
              borderRadius: "0.25rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {creating ? "Cancelar" : "+ Novo Hash de Lacração"}
          </button>
        </div>
      </div>

      {creating && (
        <div className={styles.card} style={{ maxWidth: "600px", marginBottom: "1.5rem" }}>
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600 }}>Versão do Pacote:</label>
              <input
                type="text"
                required
                value={formData.packageVersion}
                onChange={(e) => setFormData({ ...formData, packageVersion: e.target.value })}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600 }}>Nome do Software / Binário:</label>
              <input
                type="text"
                required
                placeholder="Ex: VOTA, BOLETIM, CARGA"
                value={formData.softwareName}
                onChange={(e) => setFormData({ ...formData, softwareName: e.target.value })}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600 }}>Hash SHA-512 Esperado:</label>
              <input
                type="text"
                required
                placeholder="Ex: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855..."
                value={formData.expectedHash}
                onChange={(e) => setFormData({ ...formData, expectedHash: e.target.value })}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600 }}>Lacrado por:</label>
              <input
                type="text"
                required
                value={formData.sealedBy}
                onChange={(e) => setFormData({ ...formData, sealedBy: e.target.value })}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
              />
            </div>
            <button
              type="submit"
              style={{
                padding: "0.5rem",
                background: "#16a34a",
                color: "#fff",
                border: "none",
                borderRadius: "0.25rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Salvar Hash Oficial
            </button>
          </form>
        </div>
      )}

      {loading ? (
        <p>Carregando hashes...</p>
      ) : (
        <div className={styles.tableContainer}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Versão</th>
                <th>Software</th>
                <th>Hash Oficial SHA-512</th>
                <th>Data da Cerimônia</th>
                <th>Autoridade Lacradora</th>
              </tr>
            </thead>
            <tbody>
              {digests.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.packageVersion}</strong></td>
                  <td>{d.softwareName}</td>
                  <td>
                    <code style={{ fontSize: "0.75rem", wordBreak: "break-all" }}>{d.expectedHash}</code>
                  </td>
                  <td>{new Date(d.ceremonyDate).toLocaleDateString()}</td>
                  <td>{d.sealedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
