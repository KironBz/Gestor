"""Control local y de solo lectura para un respaldo de YESS. Solo imprime conteos."""
import argparse
import json
from collections import Counter, defaultdict
from decimal import Decimal
from pathlib import Path


def revisar(datos):
    grupos = ['cuentas', 'personas', 'categorias', 'metas', 'movimientos']
    ids = {}
    alertas = Counter()
    for grupo in grupos:
        filas = datos[grupo]
        if not isinstance(filas, list):
            raise ValueError()
        claves = [f['id'] for f in filas]
        if any(not isinstance(i, str) or not i.strip() for i in claves):
            raise ValueError()
        ids[grupo] = set(claves)
        alertas['IDs repetidos en ' + grupo] = len(filas) - len(ids[grupo])

    origenes, pagos, pares = defaultdict(list), Counter(), defaultdict(list)
    tipos = {'Cargo': 'Egreso', 'Préstamo': 'Ingreso', 'Abono': 'Ingreso', 'Pago': 'Egreso'}
    for m in datos['movimientos']:
        t, cat, monto = m['tipo'], m['categoria'], m['monto']
        if type(monto) not in (Decimal, int) or monto <= 0:
            raise ValueError()
        if t not in ('Ingreso', 'Egreso') or tipos.get(cat, t) != t:
            alertas['Tipo o sentido inesperado'] += 1
        for campo, grupo in [('cuentaId','cuentas'), ('personaId','personas'),
                             ('categoriaId','categorias'), ('metaId','metas')]:
            valor = m.get(campo)
            if (valor or campo == 'cuentaId') and valor not in ids[grupo]:
                alertas['Enlace roto en ' + campo] += 1
        if cat == 'Transferencia':
            pares[m['fechaOcurrido'][:10], monto].append((t, m['cuentaId']))
        if cat in tipos:
            ref = m.get('referenciaAuto')
            if not ref or not m.get('personaId'):
                alertas['Deuda o pago sin referencia o persona'] += 1
            if ref:
                clave = ('PR' if cat in ('Préstamo','Pago') else 'CR', ref)
                if cat in ('Préstamo','Cargo'):
                    origenes[clave].append(m.get('montoFinal') or monto)
                else:
                    pagos[clave] += monto
    for grupo in pares.values():
        if len(grupo) != 2 or len({t for t, _ in grupo}) != 2 or len({a for _, a in grupo}) != 2:
            alertas['Grupos de transferencias por revisar'] += 1
    for k, importes in origenes.items():
        if len(importes) != 1:
            alertas['Referencias de origen repetidas'] += 1
        elif pagos[k] > importes[0]:
            alertas['Posible sobrepago'] += 1
    alertas['Referencias de pago sin origen'] = len(pagos.keys() - origenes.keys())
    return +alertas


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archivo', type=Path)
    try:
        datos = json.loads(parser.parse_args().archivo.read_text(encoding='utf-8-sig'), parse_float=Decimal)
        resultado = revisar(datos)
    except (OSError, ValueError, TypeError, KeyError, AttributeError, ArithmeticError):
        raise SystemExit('Entrada incompatible o ilegible. Revisa el formato localmente.')
    for nombre, cantidad in sorted(resultado.items()):
        print(nombre, cantidad)
    print('Alertas totales', sum(resultado.values()))
    raise SystemExit(int(bool(resultado)))
