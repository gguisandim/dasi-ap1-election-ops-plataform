import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { urnaIntegrityApi } from "./service";
import styles from "./urna-integrity.module.css";

export const CreateUrnaSessionPage: React.FC = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    electionId: "elec-2026-geral",
    electoralZoneId: "zone-001",
    pollingSectionId: "sec-0042",
    urnaSerialNumber: "",
    modality: "PARALLEL_VOTING" as "PARALLEL_VOTING" | "SECTION_BIOMETRIC",
    scheduledDate: new Date().toISOString().split("T")[0],
    operatorName: "",
    auditorName: "",
    auditorEntity: "OAB / Ministério Público",
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.urnaSerialNumber || !formData.operatorName || !formData.auditorName) {
      alert("Preencha todos os campos obrigatórios.");
      return;
    }

    try {
      setLoading(true);
      const session = await urnaIntegrityApi.createSession(formData);
      navigate(`/urna-integrity/sessions/${session.id}`);
    } catch (err: any) {
      alert(err.message || "Falha ao criar sessão de auditoria.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <Link to="/urna-integrity" style={{ fontSize: "0.875rem", color: "#64748b" }}>
            ← Voltar para painel
          </Link>
          <h1 className={styles.title}>Nova Sessão de Auditoria de Urna</h1>
          <p className={styles.subtitle}>
            Abertura de auditoria para urna sorteada para votação paralela ou teste com biometria.
          </p>
        </div>
      </div>

      <div className={styles.card} style={{ maxWidth: "600px" }}>
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div>
            <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.25rem" }}>
              Número de Série da Urna Sorteada *:
            </label>
            <input
              type="text"
              required
              placeholder="Ex: UE2020-994821"
              value={formData.urnaSerialNumber}
              onChange={(e) => setFormData({ ...formData, urnaSerialNumber: e.target.value })}
              style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.25rem" }}>
              Modalidade de Auditoria:
            </label>
            <select
              value={formData.modality}
              onChange={(e) => setFormData({ ...formData, modality: e.target.value as any })}
              style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
            >
              <option value="PARALLEL_VOTING">Teste de Integridade (Votação Paralela)</option>
              <option value="SECTION_BIOMETRIC">Teste de Autenticidade com Biometria na Seção</option>
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.25rem" }}>
              Data Agendada:
            </label>
            <input
              type="date"
              required
              value={formData.scheduledDate}
              onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
              style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.25rem" }}>
              Nome do Operador da JE *:
            </label>
            <input
              type="text"
              required
              placeholder="Nome do servidor da Justiça Eleitoral"
              value={formData.operatorName}
              onChange={(e) => setFormData({ ...formData, operatorName: e.target.value })}
              style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.25rem" }}>
              Nome do Auditor Responsável *:
            </label>
            <input
              type="text"
              required
              placeholder="Nome do auditor ou fiscal"
              value={formData.auditorName}
              onChange={(e) => setFormData({ ...formData, auditorName: e.target.value })}
              style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.25rem" }}>
              Entidade / Partido do Auditor:
            </label>
            <input
              type="text"
              placeholder="Ex: OAB, MPF, Partido Alfa"
              value={formData.auditorEntity}
              onChange={(e) => setFormData({ ...formData, auditorEntity: e.target.value })}
              style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              padding: "0.75rem",
              background: "#0284c7",
              color: "#fff",
              border: "none",
              borderRadius: "0.25rem",
              fontWeight: 600,
              cursor: "pointer",
              marginTop: "0.5rem",
            }}
          >
            {loading ? "Abrindo Sessão..." : "Abrir Sessão de Auditoria"}
          </button>
        </form>
      </div>
    </div>
  );
};
