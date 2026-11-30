import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { UrnaIntegritySessionItem } from "../types";
import { urnaIntegrityApi, type DashboardResponse } from "./service";
import styles from "./urna-integrity.module.css";

export const UrnaIntegrityDashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    urnaIntegrityApi
      .getDashboard()
      .then(setData)
      .catch((err) => setError(err.message || "Erro ao carregar dados do dashboard."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className={styles.container}><p>Carregando painel de auditoria...</p></div>;
  if (error) return <div className={styles.container}><p style={{ color: "red" }}>{error}</p></div>;
  if (!data) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Auditoria de Integridade de Urnas</h1>
          <p className={styles.subtitle}>
            Monitoramento de votação paralela, biometria e integridade criptográfica (TSE).
          </p>
        </div>
        <div>
          <Link
            to="/urna-integrity/sessions/new"
            style={{
              padding: "0.5rem 1rem",
              background: "#0284c7",
              color: "#fff",
              borderRadius: "0.375rem",
              textDecoration: "none",
              fontWeight: 600,
            }}
          >
            + Nova Sessão de Auditoria
          </Link>
        </div>
      </div>

      <div className={styles.grid}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Total de Sessões</span>
          <span className={styles.statValue}>{data.stats.totalSessions}</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Votação Paralela</span>
          <span className={styles.statValue}>{data.stats.parallelVotingCount}</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Sessões Concluídas</span>
          <span className={styles.statValue} style={{ color: "#16a34a" }}>
            {data.stats.concludedCount}
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Discrepâncias de Voto</span>
          <span
            className={styles.statValue}
            style={{ color: data.stats.discrepancyCount > 0 ? "#dc2626" : "#16a34a" }}
          >
            {data.stats.discrepancyCount}
          </span>
        </div>
      </div>

      <div className={styles.tableContainer}>
        <div style={{ padding: "1rem", borderBottom: "1px solid var(--color-border, #e2e8f0)" }}>
          <h2 style={{ margin: 0, fontSize: "1.125rem", fontWeight: 600 }}>Sessões Recentes</h2>
        </div>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Código</th>
              <th>Nº Série Urna</th>
              <th>Modalidade</th>
              <th>Status</th>
              <th>Discrepâncias</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {data.recentSessions.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: "2rem" }}>
                  Nenhuma sessão de auditoria cadastrada.
                </td>
              </tr>
            ) : (
              data.recentSessions.map((session: UrnaIntegritySessionItem) => (
                <tr key={session.id}>
                  <td><strong>{session.code}</strong></td>
                  <td>{session.urnaSerialNumber}</td>
                  <td>{session.modality === "PARALLEL_VOTING" ? "Votação Paralela" : "Biometria Seção"}</td>
                  <td>
                    <span className={`${styles.badge} ${styles[`badge${session.status.charAt(0) + session.status.slice(1).toLowerCase()}`] || ""}`}>
                      {session.status}
                    </span>
                  </td>
                  <td>
                    {session.discrepancyCount > 0 ? (
                      <span style={{ color: "#dc2626", fontWeight: "bold" }}>{session.discrepancyCount}</span>
                    ) : (
                      <span style={{ color: "#16a34a" }}>0</span>
                    )}
                  </td>
                  <td>
                    <Link to={`/urna-integrity/sessions/${session.id}`} style={{ color: "#0284c7" }}>
                      Ver Cockpit →
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const UrnaIntegritySessionsPage: React.FC = () => {
  const [sessions, setSessions] = useState<UrnaIntegritySessionItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    urnaIntegrityApi
      .listSessions()
      .then(setSessions)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Sessões de Auditoria</h1>
          <p className={styles.subtitle}>Listagem de todas as urnas auditadas no pleito.</p>
        </div>
      </div>
      {loading ? (
        <p>Carregando sessões...</p>
      ) : (
        <div className={styles.tableContainer}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Código</th>
                <th>Série Urna</th>
                <th>Data Agendada</th>
                <th>Operador</th>
                <th>Auditor Responsável</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.code}</strong></td>
                  <td>{s.urnaSerialNumber}</td>
                  <td>{new Date(s.scheduledDate).toLocaleDateString()}</td>
                  <td>{s.operatorName}</td>
                  <td>{s.auditorName}</td>
                  <td>
                    <span className={`${styles.badge} ${styles[`badge${s.status.charAt(0) + s.status.slice(1).toLowerCase()}`] || ""}`}>
                      {s.status}
                    </span>
                  </td>
                  <td>
                    <Link to={`/urna-integrity/sessions/${s.id}`} style={{ color: "#0284c7" }}>
                      Acessar Cockpit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
