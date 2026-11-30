import {
  CRITICAL_SUPPLY_MOVEMENT_KINDS,
  CRITICAL_SUPPLY_MOVEMENT_LABELS,
} from "@eops/shared/contingency";
import { Badge, Card, EmptyState, Field, Input, useAsync } from "@eops/ui";
import { useState } from "react";
import { Link } from "react-router-dom";
import type {
  CriticalSupplyMovementKind,
  CriticalSupplyRecord,
} from "../types";
import {
  ActionForm,
  Choice,
  enumOptions,
  formatDate,
  Page,
  read,
  Resource,
  stockLabel,
} from "./components";
import { base, service } from "./service";
import styles from "./contingency.module.css";

function ScopeFields({ item }: { item: CriticalSupplyRecord }) {
  const [kind, setKind] = useState("GLOBAL");
  const [electoralZoneId, setZone] = useState("");
  const zones = useAsync(
    () =>
      kind === "GLOBAL" ? Promise.resolve(undefined) : service.references(),
    [kind],
  );
  const places = useAsync(
    () =>
      kind === "PLACE" && electoralZoneId
        ? service.references({ electoralZoneId })
        : Promise.resolve(undefined),
    [kind, electoralZoneId],
  );

  return (
    <div className={styles.filters}>
      <Choice
        label="Tipo de estoque"
        required
        value={kind}
        onChange={(event) => {
          setKind(event.target.value);
          setZone("");
        }}
        options={[
          { id: "GLOBAL", label: "Global" },
          { id: "ZONE", label: "Zona" },
          { id: "PLACE", label: "Local de votação" },
        ]}
      />
      {kind !== "GLOBAL" && (
        <Resource source={zones}>
          {(data) =>
            data && (
              <Choice
                label="Zona do estoque"
                name="electoralZoneId"
                required
                value={electoralZoneId}
                onChange={(event) => setZone(event.target.value)}
                options={data.zones.map(({ id, number, name }) => ({
                  id,
                  label: `Zona ${number} · ${name}`,
                }))}
              />
            )
          }
        </Resource>
      )}
      {kind === "PLACE" && electoralZoneId && (
        <Resource source={places}>
          {(data) =>
            data && (
              <Choice
                key={electoralZoneId}
                label="Local do estoque"
                name="pollingPlaceId"
                required
                options={data.pollingPlaces.map(({ id, name }) => ({
                  id,
                  label: name,
                }))}
              />
            )
          }
        </Resource>
      )}
      <input type="hidden" name="scopeKind" value={kind} />
      {kind === "GLOBAL" &&
        item.stocks.some((stock) => stock.scopeKey === "GLOBAL") && (
          <p>Estoque global já cadastrado.</p>
        )}
    </div>
  );
}

function readScope(form: FormData) {
  const scopeKind = read(form, "scopeKind");
  const electoralZoneId = read(form, "electoralZoneId") || undefined;
  const pollingPlaceId = read(form, "pollingPlaceId") || undefined;
  if (scopeKind === "ZONE" && !electoralZoneId)
    throw new Error("Selecione a zona do estoque.");
  if (scopeKind === "PLACE" && (!electoralZoneId || !pollingPlaceId))
    throw new Error("Selecione a zona e o local do estoque.");
  return { electoralZoneId, pollingPlaceId };
}

function SupplyActions({
  item,
  reload,
}: {
  item: CriticalSupplyRecord;
  reload: () => void;
}) {
  return (
    <section className={styles.actions} aria-label={`Ações de ${item.name}`}>
      <details className={styles.group}>
        <summary>Editar cadastro</summary>
        <ActionForm
          action="Salvar cadastro"
          save={async (form) => {
            await service.editSupply(item.id, {
              name: read(form, "name"),
              unit: read(form, "unit"),
              active: form.has("active"),
            });
            reload();
          }}
        >
          <div className={styles.filters}>
            <Field label="Nome">
              <Input
                name="name"
                required
                minLength={2}
                maxLength={160}
                defaultValue={item.name}
              />
            </Field>
            <Field label="Unidade">
              <Input
                name="unit"
                required
                maxLength={40}
                defaultValue={item.unit}
              />
            </Field>
          </div>
          <label className={styles.check}>
            <input type="checkbox" name="active" defaultChecked={item.active} />{" "}
            Suprimento ativo
          </label>
        </ActionForm>
      </details>
      <details className={styles.group}>
        <summary>Definir saldo e mínimo</summary>
        <ActionForm
          action="Salvar estoque"
          save={async (form) => {
            await service.stock(item.id, {
              ...readScope(form),
              quantity: Number(read(form, "quantity")),
              minimumQuantity: Number(read(form, "minimumQuantity")),
            });
            reload();
          }}
        >
          <ScopeFields item={item} />
          <div className={styles.filters}>
            <Field label="Saldo">
              <Input
                name="quantity"
                type="number"
                required
                min={0}
                max={1000000}
              />
            </Field>
            <Field label="Saldo mínimo">
              <Input
                name="minimumQuantity"
                type="number"
                required
                min={0}
                max={1000000}
              />
            </Field>
          </div>
        </ActionForm>
      </details>
      <details className={styles.group}>
        <summary>Registrar movimento</summary>
        <ActionForm
          action="Salvar movimento"
          save={async (form) => {
            await service.movement(item.id, {
              ...readScope(form),
              kind: read(form, "kind") as CriticalSupplyMovementKind,
              quantity: Number(read(form, "quantity")),
              reason: read(form, "reason"),
            });
            reload();
          }}
        >
          <ScopeFields item={item} />
          <div className={styles.filters}>
            <Choice
              label="Tipo de movimento"
              name="kind"
              required
              options={enumOptions(
                CRITICAL_SUPPLY_MOVEMENT_KINDS,
                CRITICAL_SUPPLY_MOVEMENT_LABELS,
              )}
            />
            <Field label="Quantidade (novo saldo para ajuste)">
              <Input
                name="quantity"
                type="number"
                required
                min={0}
                max={1000000}
              />
            </Field>
          </div>
          <Field label="Motivo">
            <textarea
              name="reason"
              required
              minLength={3}
              maxLength={500}
              rows={3}
            />
          </Field>
        </ActionForm>
      </details>
    </section>
  );
}

function SupplyMovements({ item }: { item: CriticalSupplyRecord }) {
  if (!item.movements.length) return <p>Nenhum movimento registrado.</p>;
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className={styles.caption}>Movimentos recentes</caption>
        <thead>
          <tr>
            <th scope="col">Data</th>
            <th scope="col">Tipo</th>
            <th scope="col">Estoque</th>
            <th scope="col">Quantidade</th>
            <th scope="col">Saldo após movimento</th>
            <th scope="col">Motivo</th>
            <th scope="col">Ator</th>
            <th scope="col">Chamado</th>
          </tr>
        </thead>
        <tbody>
          {item.movements.map((movement) => {
            const stock = item.stocks.find(({ id }) => id === movement.stockId);
            return (
              <tr key={movement.id}>
                <td>{formatDate(movement.createdAt)}</td>
                <td>{CRITICAL_SUPPLY_MOVEMENT_LABELS[movement.kind]}</td>
                <td>{stock ? stockLabel(stock) : "—"}</td>
                <td>{movement.quantity}</td>
                <td>{movement.balanceAfter}</td>
                <td>{movement.reason}</td>
                <td>{movement.actor?.name ?? "—"}</td>
                <td>
                  {movement.callId ? (
                    <Link to={`${base}/calls/${movement.callId}`}>
                      Ver chamado
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function SuppliesPage() {
  const [search, setSearch] = useState("");
  const [active, setActive] = useState("");
  const [notice, setNotice] = useState("");
  const supplies = useAsync(
    () =>
      service.supplies({
        search,
        active: active ? active === "true" : undefined,
      }),
    [search, active],
  );
  const user = useAsync(service.currentUser, []);
  const canManage = user.data?.permissions.includes(
    "contingency.supplies.manage",
  );

  return (
    <Page title="Suprimentos críticos">
      <div className={styles.filters}>
        <Field label="Buscar suprimento">
          <Input
            type="search"
            maxLength={120}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </Field>
        <Choice
          label="Situação do cadastro"
          placeholder="Todos"
          value={active}
          options={[
            { id: "true", label: "Ativos" },
            { id: "false", label: "Inativos" },
          ]}
          onChange={(event) => setActive(event.target.value)}
        />
      </div>
      {user.error && <Resource source={user}>{() => null}</Resource>}
      {notice && <div role="status">{notice}</div>}
      {canManage && (
        <Card>
          <details className={styles.actions}>
            <summary>Cadastrar suprimento</summary>
            <ActionForm
              action="Registrar suprimento"
              resetOnSuccess
              save={async (form) => {
                const created = await service.createSupply({
                  key: read(form, "key"),
                  name: read(form, "name"),
                  unit: read(form, "unit"),
                });
                setNotice(`Suprimento ${created.name} cadastrado.`);
                supplies.reload();
              }}
            >
              <div className={styles.filters}>
                <Field label="Chave">
                  <Input name="key" required minLength={2} maxLength={60} />
                </Field>
                <Field label="Nome">
                  <Input name="name" required minLength={2} maxLength={160} />
                </Field>
                <Field label="Unidade">
                  <Input name="unit" required maxLength={40} />
                </Field>
              </div>
            </ActionForm>
          </details>
        </Card>
      )}
      <Resource source={supplies}>
        {(items) =>
          items.length ? (
            items.map((item) => (
              <Card className={styles.stack} key={item.id}>
                <header className={styles.header}>
                  <h2>{item.name}</h2>
                  <div className={styles.toolbar}>
                    <span>{item.key}</span>
                    <span>
                      {item.totalQuantity} {item.unit} em estoque
                    </span>
                    <Badge tone={item.active ? "success" : "neutral"}>
                      {item.active ? "Ativo" : "Inativo"}
                    </Badge>
                  </div>
                </header>
                {item.stocks.length ? (
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <caption className={styles.caption}>
                        Estoque por localidade
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">Escopo</th>
                          <th scope="col">Saldo</th>
                          <th scope="col">Mínimo</th>
                          <th scope="col">Situação</th>
                        </tr>
                      </thead>
                      <tbody>
                        {item.stocks.map((stock) => (
                          <tr key={stock.id}>
                            <td>{stockLabel(stock)}</td>
                            <td>{stock.quantity}</td>
                            <td>{stock.minimumQuantity}</td>
                            <td>
                              <Badge tone={stock.low ? "warning" : "success"}>
                                {stock.low ? "Nível crítico" : "Regular"}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>Nenhum estoque cadastrado.</p>
                )}
                <SupplyMovements item={item} />
                {canManage && (
                  <SupplyActions
                    item={item}
                    reload={() => {
                      setNotice(`Suprimento ${item.name} atualizado.`);
                      supplies.reload();
                    }}
                  />
                )}
              </Card>
            ))
          ) : (
            <EmptyState
              title="Nenhum suprimento"
              description="Nenhum suprimento encontrado para os filtros atuais."
            />
          )
        }
      </Resource>
    </Page>
  );
}
