import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { urnaIntegrityApi, type SessionDetailsResponse } from "./service";
import styles from "./urna-integrity.module.css";

export const UrnaIntegrityCockpitPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [session, setSession] = useState<SessionDetailsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // States para ações
  const [typingBatchId, setTypingBatchId] = useState<string | null>(null);
  const [typedBy, setTypedBy] = useState("");
  const [computedVotesJson, setComputedVotesJson] = useState('{"13": 0, "22": 0}');
  const [concludingRemarks, setConcludingRemarks] = useState("");
  const [reconciling, setReconciling] = useState(false);

  const loadData = () => {
    if (!id) return;
    setLoading(true);
    urnaIntegrityApi
      .getSession(id)
      .then(setSession)
      .catch((err) => setError(err.message || "Erro ao carregar sessão."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleStartPreparation = async () => {
    if (!id) return;
    try {
      await urnaIntegrityApi.updateSession(id, {
        status: "PREPARATION",
        zeresimaVerified: true,
      });
      loadData();
    } catch (err: any) {
      alert(err.message || "Falha ao iniciar preparação.");
    }
  };

  const handleStartVoting = async () => {
    if (!id) return;
    try {
      await urnaIntegrityApi.updateSession(id, { status: "VOTING" });
      loadData();
    } catch (err: any) {
      alert(err.message || "Falha ao iniciar votação.");
    }
  };

  const handleTypeBatch = async (batchId: string) => {
    if (!id || !typedBy.trim()) {
      alert("Informe o nome do digitador.");
      return;
    }
    try {
      await urnaIntegrityApi.typeBatch(id, batchId, typedBy);
      setTypingBatchId(null);
      setTypedBy("");
      loadData();
    } catch (err: any) {
      alert(err.message || "Falha ao registrar digitação do lote.");
    }
  };

  const handleReconcile = async () => {
    if (!id) return;
    try {
      setReconciling(true);
      const parsed = JSON.parse(computedVotesJson);
      await urnaIntegrityApi.reconcileVotes(id, parsed);
      loadData();
    } catch (err: any) {
      alert(err.message || "Falha na reconciliação. Verifique o formato JSON dos votos computados.");
    } finally {
      setReconciling(false);
    }
  };

  const handleConclude = async (status: "CONCLUDED" | "INVALIDATED") => {
    if (!id) return;
    if (!concludingRemarks.trim()) {
      alert("Informe as considerações finais para a ata formal.");
      return;
    }
    try {
      await urnaIntegrityApi.concludeSession(id, {
        status,
        concludingRemarks,
      });
      loadData();
    } catch (err: any) {
      alert(err.message || "Falha ao concluir auditoria.");
    }
  };

  if (loading) return <div className={styles.container}><p>Carregando cockpit...</p></div>;
  if (error || !session) return <div className={styles.container}><p style={{ color: "red" }}>{error || "Sessão não encontrada."}</p></div>;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <Link to="/urna-integrity/sessions" style={{ fontSize: "0.875rem", color: "#64748b" }}>
            ← Voltar para listagem
          </Link>
          <h1 className={styles.title}>
            Cockpit de Auditoria: {session.code}
          </h1>
          <p className={styles.subtitle}>
            Urna Nº Série: <strong>{session.urnaSerialNumber}</strong> | Auditor: <strong>{session.auditorName}</strong>
          </p>
        </div>
        <div>
          <span className={`${styles.badge} ${styles[`badge${session.status.charAt(0) + session.status.slice(1).toLowerCase()}`] || ""}`} style={{ fontSize: "0.875rem", padding: "0.5rem 1rem" }}>
            Status: {session.status}
          </span>
        </div>
      </div>

      {/* Barra de fluxo de ciclo de vida */}
      <div className={styles.card} style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
        <strong>Avanço de Etapa:</strong>
        {session.status === "SCHEDULED" && (
          <button
            onClick={handleStartPreparation}
            style={{ padding: "0.5rem 1rem", background: "#0284c7", color: "#fff", border: "none", borderRadius: "0.25rem", cursor: "pointer" }}
          >
            Iniciar Preparação & Zerésima
          </button>
        )}
        {session.status === "PREPARATION" && (
          <button
            onClick={handleStartVoting}
            style={{ padding: "0.5rem 1rem", background: "#f59e0b", color: "#fff", border: "none", borderRadius: "0.25rem", cursor: "pointer" }}
          >
            Liberar Início da Votação
          </button>
        )}
      </div>

      <div className={styles.cockpit}>
        {/* Coluna Esquerda: Lotes e Cédulas */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div className={styles.card}>
            <h2 style={{ fontSize: "1.125rem", margin: "0 0 1rem 0" }}>Lotes de Cédulas Simuladas</h2>
            {session.ballotBatches.length === 0 ? (
              <p style={{ color: "#64748b" }}>Nenhum lote de cédulas cadastrado.</p>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Lote</th>
                    <th>Origem</th>
                    <th>Total Cédulas</th>
                    <th>Votos Esperados</th>
                    <th>Digitado na Urna?</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {session.ballotBatches.map((b) => (
                    <tr key={b.id}>
                      <td><strong>#{b.batchNumber}</strong></td>
                      <td>{b.originParty || "Geral"}</td>
                      <td>{b.totalBallots}</td>
                      <td><pre style={{ margin: 0, fontSize: "0.75rem" }}>{JSON.stringify(b.votesByOption)}</pre></td>
                      <td>
                        {b.isTyped ? (
                          <span style={{ color: "#16a34a", fontWeight: "bold" }}>✓ Sim ({b.typedBy})</span>
                        ) : (
                          <span style={{ color: "#dc2626" }}>Pendente</span>
                        )}
                      </td>
                      <td>
                        {!b.isTyped && session.status === "VOTING" && (
                          typingBatchId === b.id ? (
                            <div style={{ display: "flex", gap: "0.25rem" }}>
                              <input
                                type="text"
                                placeholder="Seu nome"
                                value={typedBy}
                                onChange={(e) => setTypedBy(e.target.value)}
                                style={{ padding: "0.25rem", fontSize: "0.75rem", width: "90px" }}
                              />
                              <button onClick={() => handleTypeBatch(b.id)} style={{ fontSize: "0.75rem" }}>OK</button>
                              <button onClick={() => setTypingBatchId(null)} style={{ fontSize: "0.75rem" }}>X</button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setTypingBatchId(b.id)}
                              style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem", background: "#0284c7", color: "#fff", border: "none", borderRadius: "0.25rem" }}
                            >
                              Registrar Digitação
                            </button>
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Reconciliação e Batimento */}
          <div className={styles.card}>
            <h2 style={{ fontSize: "1.125rem", margin: "0 0 1rem 0" }}>Batimento e Reconciliação com Boletim de Urna (BU)</h2>
            <p style={{ fontSize: "0.875rem", color: "#64748b" }}>
              Insira o totalizador extraído do Boletim de Urna (BU) para comparar com os votos digitados nas cédulas.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", margin: "1rem 0" }}>
              <label style={{ fontSize: "0.8125rem", fontWeight: 600 }}>Total de Votos no BU (JSON):</label>
              <textarea
                rows={3}
                value={computedVotesJson}
                onChange={(e) => setComputedVotesJson(e.target.value)}
                style={{ padding: "0.5rem", fontFamily: "monospace", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
              />
              <button
                disabled={reconciling}
                onClick={handleReconcile}
                style={{ alignSelf: "flex-start", padding: "0.5rem 1rem", background: "#6d28d9", color: "#fff", border: "none", borderRadius: "0.25rem", cursor: "pointer" }}
              >
                {reconciling ? "Reconciliando..." : "Executar Batimento Automatizado"}
              </button>
            </div>

            {session.status === "RECONCILING" || session.status === "CONCLUDED" ? (
              <div style={{ background: "#f8fafc", padding: "1rem", borderRadius: "0.25rem", border: "1px solid #e2e8f0" }}>
                <p><strong>Total Votos Cédulas:</strong> {session.totalExpectedVotes}</p>
                <p><strong>Total Votos BU:</strong> {session.totalComputedVotes}</p>
                <p>
                  <strong>Discrepância Total:</strong>{" "}
                  <span style={{ color: session.discrepancyCount === 0 ? "#16a34a" : "#dc2626", fontWeight: "bold" }}>
                    {session.discrepancyCount === 0 ? "0 (Batimento 100% Coincidente)" : `${session.discrepancyCount} votos divergentes`}
                  </span>
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Coluna Direita: Hashes e Conclusão */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div className={styles.card}>
            <h2 style={{ fontSize: "1.125rem", margin: "0 0 1rem 0" }}>Conferência Criptográfica</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {session.hashVerifications.length === 0 ? (
                <p style={{ color: "#64748b", fontSize: "0.875rem" }}>Nenhuma verificação de hash registrada.</p>
              ) : (
                session.hashVerifications.map((h) => (
                  <div key={h.id} style={{ borderBottom: "1px solid #e2e8f0", paddingBottom: "0.5rem", fontSize: "0.8125rem" }}>
                    <p style={{ margin: 0 }}><strong>Componente:</strong> {h.softwareComponent}</p>
                    <p style={{ margin: 0 }}>
                      <strong>Status:</strong>{" "}
                      <span style={{ color: h.status === "MATCH" ? "#16a34a" : "#dc2626", fontWeight: "bold" }}>
                        {h.status === "MATCH" ? "✓ Hashes Coincidentes" : "✗ DIVERGÊNCIA DE HASH"}
                      </span>
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className={styles.card}>
            <h2 style={{ fontSize: "1.125rem", margin: "0 0 1rem 0" }}>Encerramento da Ata Formal</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <label style={{ fontSize: "0.8125rem", fontWeight: 600 }}>Parecer Circunstanciado do Auditor:</label>
              <textarea
                rows={3}
                value={concludingRemarks}
                onChange={(e) => setConcludingRemarks(e.target.value)}
                placeholder="Ex: Auditoria realizada em conformidade com as Resoluções TSE. Sem discrepâncias."
                style={{ padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
              />
              <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.5rem" }}>
                <button
                  onClick={() => handleConclude("CONCLUDED")}
                  style={{ flex: 1, padding: "0.5rem", background: "#16a34a", color: "#fff", border: "none", borderRadius: "0.25rem", cursor: "pointer", fontWeight: 600 }}
                >
                  Homologar & Concluir
                </button>
                <button
                  onClick={() => handleConclude("INVALIDATED")}
                  style={{ flex: 1, padding: "0.5rem", background: "#dc2626", color: "#fff", border: "none", borderRadius: "0.25rem", cursor: "pointer", fontWeight: 600 }}
                >
                  Invalidar Sessão
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
