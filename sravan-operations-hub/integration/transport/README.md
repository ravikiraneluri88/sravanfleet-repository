# Transport and LR module

This workspace defines the dedicated LR Generation block and the independent movement tracking workflow.

- Every cargo movement is recorded.
- Company vehicles on port -> Sravan warehouse/CFS internal movements are tracking-only (no LR).
- Outside/hired vehicles require an LR.
- Warehouse <-> factory/plant and CFS <-> factory/plant movements require an LR.
- LR is a linked document; it is not the movement record itself.

See `docs/LR-AND-TRANSPORT-ARCHITECTURE.md` and `supabase/transport_lr_module.sql`.

The SQL is a draft migration for a reviewed development database. It is not safe to run blindly against production or an unknown existing schema.
