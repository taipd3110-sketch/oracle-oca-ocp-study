# C-LAB-20 · Lab 20 Resource Manager (dba-educator)
- File: src/content/docs/labs/lab-20-resource-manager.mdx (sidebar.order 20, link /lessons/ocp/09-resource-manager-scheduler/)
- Nội dung: pending area, group OLTP_GRP/BATCH_GRP, mapping ORACLE_USER + switch privs, DAYTIME_PLAN (mgmt_p1, active_sess_pool/queueing, max_idle, switch LOW_GROUP theo elapsed/IO), kích hoạt PDB, test 2-3 session, V$RSRC_*, CDB plan shares/utilization_limit, dọn dẹp.
- Nguồn: lesson-20.txt viết lại; thay EM + HR/SCOTT/PM bằng SQL*Plus và user RM_OLTP/RM_BATCH tự tạo. Build: Complete!, không lỗi.
- Cần review: CPU_MANAGED của PDB plan khi chưa có CDB plan; output mẫu là minh họa rút gọn; ORA-07454 khi hết queue timeout.
