"""Casos sintéticos para el diagnóstico local de YESS."""
import unittest
from decimal import Decimal
from revisar_respaldo import revisar


def libro():
    return dict(cuentas=[dict(id="a"), dict(id="b")], personas=[dict(id="p")],
                categorias=[], metas=[], movimientos=[])


def fila(i, tipo, cat, cuenta="a", monto=10, **otros):
    return dict(id=str(i), tipo=tipo, categoria=cat, cuentaId=cuenta,
                fechaOcurrido="2000-01-01", monto=monto, **otros)


class Control(unittest.TestCase):
    def test_par(self):
        d = libro()
        d['movimientos'] = [fila(1, "Ingreso", "Transferencia"),
                            fila(2, "Egreso", "Transferencia", "b")]
        self.assertFalse(revisar(d))
        d['movimientos'].pop()
        self.assertEqual(revisar(d)['Grupos de transferencias por revisar'], 1)

    def test_meta(self):
        d = libro()
        d['movimientos'] = [fila(1, "Ingreso", "Ahorro", metaId="z")]
        self.assertEqual(revisar(d)['Enlace roto en metaId'], 1)

    def test_pagos(self):
        d = libro()
        args = dict(personaId="p", referenciaAuto="r")
        d['movimientos'] = [fila(1, "Ingreso", "Préstamo", **args),
                            fila(2, "Egreso", "Pago", **args)]
        self.assertFalse(revisar(d))
        d['movimientos'][1]['monto'] = Decimal("10.01")
        self.assertEqual(revisar(d)['Posible sobrepago'], 1)
        d['movimientos'].pop(0)
        self.assertEqual(revisar(d)['Referencias de pago sin origen'], 1)

    def test_duplicados(self):
        d = libro()
        d['cuentas'].append(dict(id="b"))
        self.assertEqual(revisar(d)['IDs repetidos en cuentas'], 1)

    def test_datos_incompletos(self):
        with self.assertRaises(KeyError):
            revisar({})


if __name__ == '__main__':
    unittest.main()
