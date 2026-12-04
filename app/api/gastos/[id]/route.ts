import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase-server';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
    const supabase = await createClient();
  try {
    const { id } = await params;
    
    const { data, error } = await supabase.from('gastos')
      .select(`
        *,
        categorias (
          id,
          nombre,
          icono
        )
      `)
      .eq('id', id)
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error('Error en GET gasto:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
    const supabase = await createClient();
  try {
    const { id } = await params;
    const body = await request.json();
    
    // Solo se actualizan los campos enviados (la edición rápida manda pocos)
    const updateData: any = {};
    if ('fecha' in body) updateData.fecha = body.fecha;
    if ('descripcion' in body) updateData.descripcion = body.descripcion;
    if ('monto' in body) updateData.monto = parseFloat(body.monto);
    if ('metodo_pago' in body) updateData.metodo_pago = body.metodo_pago;
    if ('pagado' in body) updateData.pagado = Boolean(body.pagado);

    if ('categoria_id' in body) {
      const categoriaId = parseInt(body.categoria_id);
      if (Number.isNaN(categoriaId)) {
        return NextResponse.json(
          { success: false, error: 'Debes elegir una categoría' },
          { status: 400 }
        );
      }
      updateData.categoria_id = categoriaId;
    }

    const { data, error } = await supabase.from('gastos')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error('Error en PUT gasto:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
    const supabase = await createClient();
  try {
    const { id } = await params;
    const body = await request.json();
    
    const updateData: any = {};
    
    if ('pagado' in body) {
      updateData.pagado = Boolean(body.pagado);
    }
    
    if ('monto' in body && body.monto !== undefined && body.monto !== null) {
      updateData.monto = parseFloat(body.monto);
    }
    
    if ('descripcion' in body && body.descripcion !== undefined) {
      updateData.descripcion = body.descripcion;
    }
    
    const { data, error } = await supabase.from('gastos')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error('Error en PATCH gasto:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
    const supabase = await createClient();
  try {
    const { id } = await params;
    
    const { error } = await supabase.from('gastos')
      .delete()
      .eq('id', id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error en DELETE gasto:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
