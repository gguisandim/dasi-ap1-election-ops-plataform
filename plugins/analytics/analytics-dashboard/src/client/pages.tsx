import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { AnalyticsOverview } from "../types";
import { analyticsDashboardApi } from "./service";
import styles from "./analytics.module.css";

export const AnalyticsDashboardPage: React.FC = () => {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    analyticsDashboardApi
      .getOverview()
      .then(setData)
      .catch((err) => setError(err.message || "Erro ao carregar dados analíticos."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className={styles.container}><p>Carregando painel analítico...</p></div>;
  if (error) return <div className={styles.container}><p style={{ color: "red" }}>{error}</p></div>;
  if (!data) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Painel de Análise Operacional (KPIs)</h1>
          <p className={styles.subtitle}>
            Monitoramento executivo de metas, eficiência operacional e integridade de pleito.
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <Link
            to="/analytics-dashboard/exports"
            style={{
              padding: "0.5rem 1rem",
              background: "#475569",
              color: "#fff",
              borderRadius: "0.375rem",
              textDecoration: "none",
              fontWeight: 600,
            }}
          >
            Exportar Dados
          </Link>
          <Link
            to="/analytics-dashboard/kpis"
            style={{
              padding: "0.5rem 1rem",
              background: "#0284c7",
              color: "#fff",
              borderRadius: "0.375rem",
              textDecoration: "none",
              fontWeight: 600,
            }}
          >
            + Novo KPI
          </Link>
        </div>
      </div>

      <div className={styles.summaryGrid}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Total de Indicadores</span>
          <span className={styles.statValue}>{data.totalKpis}</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>No Alvo (On Track)</span>
          <span className={styles.statValue} style={{ color: "#16a34a" }}>
            {data.onTrackCount}
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Em Atenção (At Risk)</span>
          <span className={styles.statValue} style={{ color: "#d97706" }}>
            {data.atRiskCount}
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Críticos (Critical)</span>
          <span className={styles.statValue} style={{ color: "#dc2626" }}>
            {data.criticalCount}
          </span>
        </div>
      </div>

      <div>
        <h2 style={{ fontSize: "1.125rem", margin: "1rem 0" }}>Indicadores-Chave de Desempenho</h2>
        {data.kpis.length === 0 ? (
          <div className={styles.card}>
            <p style={{ color: "#64748b", textAlign: "center", margin: "2rem 0" }}>
              Nenhum KPI configurado no momento. Clique em "+ Novo KPI" para criar o primeiro indicador.
            </p>
          </div>
        ) : (
          <div className={styles.kpiGrid}>
            {data.kpis.map((kpi) => {
              const progressPct = Math.min(
                100,
                Math.round((kpi.currentValue / (kpi.targetValue || 1)) * 100),
              );
              const barColor =
                kpi.status === "ON_TRACK"
                  ? "#16a34a"
                  : kpi.status === "AT_RISK"
                  ? "#d97706"
                  : "#dc2626";

              return (
                <div key={kpi.id} className={styles.kpiCard}>
                  <div>
                    <div className={styles.kpiHeader}>
                      <span className={styles.kpiCode}>{kpi.code}</span>
                      <span
                        className={`${styles.badge} ${
                          kpi.status === "ON_TRACK"
                            ? styles.badgeOnTrack
                            : kpi.status === "AT_RISK"
                            ? styles.badgeAtRisk
                            : styles.badgeCritical
                        }`}
                      >
                        {kpi.status}
                      </span>
                    </div>
                    <h3 className={styles.kpiName}>{kpi.name}</h3>
                    <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "0.25rem 0" }}>
                      Categoria: <strong>{kpi.category}</strong>
                    </p>
                  </div>

                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                      <span style={{ fontSize: "1.5rem", fontWeight: 700, color: "#0f172a" }}>
                        {kpi.currentValue} {kpi.unit}
                      </span>
                      <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                        Meta: {kpi.targetValue} {kpi.unit}
                      </span>
                    </div>
                    <div className={styles.progressBarContainer}>
                      <div
                        className={styles.progressBar}
                        style={{ width: `${progressPct}%`, background: barColor }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const OperationalKpisManagementPage: React.FC = () => {
  const [kpis, setKpis] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    category: "OPERATIONS",
    currentValue: 0,
    targetValue: 100,
    unit: "%",
    description: "",
  });

  const loadData = () => {
    setLoading(true);
    analyticsDashboardApi
      .listKpis()
      .then(setKpis)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await analyticsDashboardApi.createKpi(formData);
      setCreating(false);
      setFormData({
        code: "",
        name: "",
        category: "OPERATIONS",
        currentValue: 0,
        targetValue: 100,
        unit: "%",
        description: "",
      });
      loadData();
    } catch (err: any) {
      alert(err.message || "Erro ao cadastrar KPI.");
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <Link to="/analytics-dashboard" style={{ fontSize: "0.875rem", color: "#64748b" }}>
            ← Voltar para Dashboard
          </Link>
          <h1 className={styles.title}>Gestão de Metas e KPIs Operacionais</h1>
        </div>
        <button
          onClick={() => setCreating(!creating)}
          style={{
            padding: "0.5rem 1rem",
            background: "#0284c7",
            color: "#fff",
            border: "none",
            borderRadius: "0.375rem",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          {creating ? "Cancelar" : "+ Novo Indicador"}
        </button>
      </div>

      {creating && (
        <div className={styles.card} style={{ maxWidth: "600px" }}>
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600 }}>Código Único (Ex: KPI_PRESENCA_MESARIOS):</label>
              <input
                type="text"
                required
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600 }}>Nome da Métrica:</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600 }}>Categoria:</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
              >
                <option value="OPERATIONS">Operações</option>
                <option value="LOGISTICS">Logística</option>
                <option value="AUDIT">Auditoria</option>
                <option value="INCIDENTS">Incidentes</option>
                <option value="WORKFORCE">Força de Trabalho</option>
              </select>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.5rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600 }}>Valor Atual:</label>
                <input
                  type="number"
                  value={formData.currentValue}
                  onChange={(e) => setFormData({ ...formData, currentValue: Number(e.target.value) })}
                  style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600 }}>Meta:</label>
                <input
                  type="number"
                  value={formData.targetValue}
                  onChange={(e) => setFormData({ ...formData, targetValue: Number(e.target.value) })}
                  style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 600 }}>Unidade:</label>
                <input
                  type="text"
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  style={{ width: "100%", padding: "0.5rem", borderRadius: "0.25rem", border: "1px solid #cbd5e1" }}
                />
              </div>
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
              Salvar KPI
            </button>
          </form>
        </div>
      )}

      {loading ? (
        <p>Carregando KPIs...</p>
      ) : (
        <div className={styles.card} style={{ padding: 0, overflow: "hidden" }}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Código</th>
                <th>Nome</th>
                <th>Categoria</th>
                <th>Valor Atual</th>
                <th>Meta</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {kpis.map((k) => (
                <tr key={k.id}>
                  <td><code>{k.code}</code></td>
                  <td><strong>{k.name}</strong></td>
                  <td>{k.category}</td>
                  <td>{k.currentValue} {k.unit}</td>
                  <td>{k.targetValue} {k.unit}</td>
                  <td>
                    <span
                      className={`${styles.badge} ${
                        k.status === "ON_TRACK"
                          ? styles.badgeOnTrack
                          : k.status === "AT_RISK"
                          ? styles.badgeAtRisk
                          : styles.badgeCritical
                      }`}
                    >
                      {k.status}
                    </span>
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

export const ReportExportsPage: React.FC = () => {
  const [exports, setExports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [downloadPayload, setDownloadPayload] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    analyticsDashboardApi
      .listExports()
      .then(setExports)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleExport = async (format: "CSV" | "JSON") => {
    try {
      setExporting(true);
      const res = await analyticsDashboardApi.exportReport({
        reportName: "Relatório Consolidado de Metas e KPIs",
        format,
      });
      setDownloadPayload(res.payload);
      loadData();
    } catch (err: any) {
      alert(err.message || "Erro ao emitir relatório.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <Link to="/analytics-dashboard" style={{ fontSize: "0.875rem", color: "#64748b" }}>
            ← Voltar para Dashboard
          </Link>
          <h1 className={styles.title}>Central de Exportação de Relatórios</h1>
          <p className={styles.subtitle}>Geração de extratos tabulares estruturados para auditoria e controle.</p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button
            disabled={exporting}
            onClick={() => handleExport("CSV")}
            style={{ padding: "0.5rem 1rem", background: "#0284c7", color: "#fff", border: "none", borderRadius: "0.25rem", cursor: "pointer", fontWeight: 600 }}
          >
            Exportar CSV
          </button>
          <button
            disabled={exporting}
            onClick={() => handleExport("JSON")}
            style={{ padding: "0.5rem 1rem", background: "#334155", color: "#fff", border: "none", borderRadius: "0.25rem", cursor: "pointer", fontWeight: 600 }}
          >
            Exportar JSON
          </button>
        </div>
      </div>

      {downloadPayload && (
        <div className={styles.card} style={{ background: "#f8fafc", border: "1px solid #cbd5e1" }}>
          <h3 style={{ margin: 0, fontSize: "1rem" }}>Prévia do Extrato Gerado:</h3>
          <pre style={{ maxHeight: "200px", overflow: "auto", background: "#fff", padding: "0.5rem", borderRadius: "0.25rem", fontSize: "0.75rem" }}>
            {downloadPayload}
          </pre>
        </div>
      )}

      {loading ? (
        <p>Carregando histórico de exportações...</p>
      ) : (
        <div className={styles.card} style={{ padding: 0, overflow: "hidden" }}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>ID Extrato</th>
                <th>Relatório</th>
                <th>Formato</th>
                <th>Registros</th>
                <th>Exportado por</th>
                <th>Data</th>
              </tr>
            </thead>
            <tbody>
              {exports.map((e) => (
                <tr key={e.id}>
                  <td><code>{e.id}</code></td>
                  <td><strong>{e.reportName}</strong></td>
                  <td><span className={styles.badge} style={{ background: "#e2e8f0" }}>{e.format}</span></td>
                  <td>{e.recordsCount}</td>
                  <td>{e.exportedBy}</td>
                  <td>{new Date(e.exportedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
