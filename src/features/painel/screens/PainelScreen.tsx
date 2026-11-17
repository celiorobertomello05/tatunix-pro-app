import { Carregando, TituloPagina } from "../../../shared/ui";
import { useApp } from "../../acesso/store/AppStore";
import { PainelPlataforma } from "../components/PainelPlataforma";
import { PainelEstudio } from "../components/PainelEstudio";

/** Dashboard: o conteúdo muda conforme o perfil; os dados já chegam filtrados pelo RLS. */
export default function PainelScreen() {
  const { acesso } = useApp();
  if (!acesso?.perfil) return <Carregando />;
  const hoje = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
  const titulo =
    acesso.perfil === "SUPER_ADMIN" ? "Painel da Plataforma" : acesso.perfil === "ADMIN" ? "Painel de Estúdio" : "Meu Painel";

  return (
    <>
      <TituloPagina titulo={titulo} subtitulo={`Olá, ${acesso.nome ?? ""} · ${hoje.charAt(0).toUpperCase()}${hoje.slice(1)}`} />
      {acesso.perfil === "SUPER_ADMIN" ? <PainelPlataforma /> : <PainelEstudio acesso={acesso} />}
    </>
  );
}
