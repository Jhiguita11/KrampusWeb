-- Reinicio del ranking (diciembre 2026): las marcas anteriores se hicieron con otras reglas
-- (juego más lento, menos obstáculos y, en celular, metros contados por píxeles).
-- Se borran solo las marcas y las partidas en curso. Los apodos y las autorizaciones
-- de cada persona se conservan: su próxima partida publicada vuelve a entrar al ranking.
-- Correr DESPUÉS de 003_velocidad.sql.
delete from private.marcas;
delete from private.partidas;
