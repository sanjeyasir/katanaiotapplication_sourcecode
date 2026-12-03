import React, { useEffect, useState } from "react";
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Form,
  Table,
  Badge,
  Alert,
  Modal,
  Spinner,
  InputGroup
} from "react-bootstrap";
import {
  AVAILABLE_ROLES,
  AVAILABLE_MODULES,
  SUPER_ADMIN_EMAIL,
  isSuperAdminUser,
  fetchAllUsers,
  createUserAccount,
  updateUserAccess,
  adminResetUserPassword,
  sendFirebaseResetLink,
  fetchPendingPasswordResets,
  dismissPasswordResetRequest
} from "../services/userAccessService";

export default function RoleAccessPage({ currentUser, currentTimeSLST, onBackToPortal, onLogout }) {
  const [users, setUsers] = useState([]);
  const [resetRequests, setResetRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Create User Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newPassword, setNewPassword] = useState("welcome123");
  const [showNewPassword, setShowNewPassword] = useState(true);
  const [newRole, setNewRole] = useState("Machine Operator");
  const [newModules, setNewModules] = useState(["cutter"]);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  // Edit User Modal State
  const [editingUser, setEditingUser] = useState(null);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editRole, setEditRole] = useState("Machine Operator");
  const [editModules, setEditModules] = useState(["cutter"]);
  const [isUpdating, setIsUpdating] = useState(false);

  // Reset Password Modal State
  const [resetTarget, setResetTarget] = useState(null); // { uid, email, requestId? }
  const [tempPassword, setTempPassword] = useState("welcome123");
  const [isResetting, setIsResetting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [userList, pendingResets] = await Promise.all([
        fetchAllUsers(),
        fetchPendingPasswordResets().catch(() => [])
      ]);
      setUsers(userList);
      setResetRequests(pendingResets);
    } catch (err) {
      setError(err.message || "Failed to load user access records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuperAdminUser(currentUser)) {
      loadAll();
    }
  }, [currentUser?.email]);

  if (!isSuperAdminUser(currentUser)) {
    return (
      <Container className="py-5">
        <Alert variant="danger" className="shadow-sm">
          <Alert.Heading>Restricted Access</Alert.Heading>
          <p className="mb-3">
            Role &amp; User Access Management is strictly restricted to <strong>{SUPER_ADMIN_EMAIL}</strong>.
          </p>
          <Button variant="outline-danger" size="sm" onClick={onBackToPortal}>
            Return to Katana Portal
          </Button>
        </Alert>
      </Container>
    );
  }

  const toggleModule = (list, setList, modKey) => {
    if (list.includes(modKey)) {
      const next = list.filter((k) => k !== modKey);
      setList(next.length > 0 ? next : [modKey]);
    } else {
      setList([...list, modKey]);
    }
  };

  const handleOpenCreate = () => {
    setNewEmail("");
    setNewDisplayName("");
    setNewPassword("welcome123");
    setShowNewPassword(true);
    setNewRole("Machine Operator");
    setNewModules(["cutter"]);
    setCreateError("");
    setShowCreateModal(true);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateError("");
    setError("");
    setSuccess("");
    setIsCreating(true);
    try {
      const res = await createUserAccount({
        email: newEmail.trim().toLowerCase(),
        password: newPassword.trim(),
        displayName: newDisplayName.trim(),
        role: newRole,
        allowedModules: newModules
      });
      setSuccess(res.message || `User account ${newEmail} created successfully.`);
      setShowCreateModal(false);
      await loadAll();
    } catch (err) {
      setCreateError(err.message || "Failed to create user account.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleInlineRoleChange = async (user, roleValue) => {
    setError("");
    setSuccess("");
    try {
      await updateUserAccess(user.uid, { role: roleValue });
      setUsers((prev) => prev.map((u) => (u.uid === user.uid ? { ...u, role: roleValue } : u)));
      setSuccess(`Role updated to "${roleValue}" for ${user.email}.`);
    } catch (err) {
      setError(err.message || "Failed to update role.");
    }
  };

  const handleStatusToggle = async (user) => {
    if ((user.email || "").toLowerCase() === SUPER_ADMIN_EMAIL) return;
    const nextStatus = user.status === "active" ? "inactive" : "active";
    setError("");
    setSuccess("");
    try {
      await updateUserAccess(user.uid, { status: nextStatus });
      setUsers((prev) => prev.map((u) => (u.uid === user.uid ? { ...u, status: nextStatus } : u)));
      setSuccess(`Account ${user.email} marked as ${nextStatus}.`);
    } catch (err) {
      setError(err.message || "Failed to update user status.");
    }
  };

  const handleOpenEdit = (user) => {
    setEditingUser(user);
    setEditDisplayName(user.displayName || "");
    setEditRole(user.role || "Machine Operator");
    setEditModules(Array.isArray(user.allowedModules) && user.allowedModules.length > 0 ? user.allowedModules : ["cutter"]);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setIsUpdating(true);
    setError("");
    setSuccess("");
    try {
      await updateUserAccess(editingUser.uid, {
        displayName: editDisplayName.trim(),
        role: editRole,
        allowedModules: editModules
      });
      setSuccess(`Updated access profile for ${editingUser.email}.`);
      setEditingUser(null);
      await loadAll();
    } catch (err) {
      setError(err.message || "Failed to update user profile.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleOpenResetModal = (user, requestId = null) => {
    setResetTarget({ uid: user.uid, email: user.email, requestId });
    setTempPassword("welcome123");
  };

  const handleApproveRequest = (reqItem) => {
    const matched = users.find((u) => (u.email || "").toLowerCase() === (reqItem.email || "").toLowerCase());
    if (!matched) {
      setError(`No registered account found for "${reqItem.email}".`);
      return;
    }
    handleOpenResetModal(matched, reqItem.id);
  };

  const handleConfirmTempPasswordReset = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setIsResetting(true);
    setError("");
    setSuccess("");
    try {
      const res = await adminResetUserPassword(
        resetTarget.uid,
        tempPassword.trim(),
        resetTarget.requestId,
        resetTarget.email
      );
      setSuccess(res?.message || `Password reset completed for ${resetTarget.email}.`);
      setResetTarget(null);
      await loadAll();
    } catch (err) {
      setError(err.message || "Failed to reset password.");
    } finally {
      setIsResetting(false);
    }
  };

  const handleSendEmailResetLink = async (email) => {
    setIsResetting(true);
    setError("");
    setSuccess("");
    try {
      await sendFirebaseResetLink(email);
      setSuccess(`Firebase password reset email sent to ${email}.`);
      setResetTarget(null);
    } catch (err) {
      setError(err.message || "Could not send password reset email.");
    } finally {
      setIsResetting(false);
    }
  };

  const handleDismissRequest = async (reqItem) => {
    setError("");
    setSuccess("");
    try {
      await dismissPasswordResetRequest(reqItem.id);
      setResetRequests((prev) => prev.filter((r) => r.id !== reqItem.id));
      setSuccess(`Dismissed password reset request for ${reqItem.email}.`);
    } catch (err) {
      setError(err.message || "Failed to dismiss request.");
    }
  };

  return (
    <div className="min-vh-100 pb-5 bg-light">
      {/* Top Header */}
      <header className="wb-header">
        <div className="container-fluid p-0 d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-2.5">
            <div className="wb-logo-box shadow-sm bg-dark text-white d-flex align-items-center justify-content-center">
              <i className="bi bi-shield-lock-fill fs-5"></i>
            </div>
            <div>
              <div className="fw-bold text-dark lh-sm fs-6 fs-sm-5">
                Role-Based Access Management
              </div>
              <div className="text-primary text-uppercase fw-bold" style={{ fontSize: "0.65rem", letterSpacing: "0.05em" }}>
                Super Admin Console • {SUPER_ADMIN_EMAIL}
              </div>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 flex-wrap ms-auto">
            <Button
              variant="outline-primary"
              size="sm"
              className="fw-bold shadow-none d-flex align-items-center"
              onClick={onBackToPortal}
            >
              <i className="bi bi-grid-fill me-1.5"></i>
              Katana Portal
            </Button>

            {currentTimeSLST && (
              <div className="badge bg-white text-secondary border px-2.5 py-1.5 font-monospace fw-semibold shadow-sm d-none d-md-inline-flex align-items-center">
                <i className="bi bi-clock text-primary me-2"></i>
                <span>{currentTimeSLST.timeString} (+05:30)</span>
              </div>
            )}

            <Button
              variant="outline-danger"
              size="sm"
              className="fw-semibold px-2.5 py-1"
              onClick={onLogout}
            >
              <i className="bi bi-box-arrow-right me-1"></i> Sign Out
            </Button>
          </div>
        </div>
      </header>

      <Container fluid className="px-3 px-md-4 py-4">
        {/* Feedback Banners */}
        {error && (
          <Alert variant="danger" dismissible onClose={() => setError("")} className="shadow-sm">
            <i className="bi bi-exclamation-triangle-fill me-2"></i>
            {error}
          </Alert>
        )}
        {success && (
          <Alert variant="success" dismissible onClose={() => setSuccess("")} className="shadow-sm">
            <i className="bi bi-check-circle-fill me-2"></i>
            {success}
          </Alert>
        )}

        {/* Top Action Bar */}
        <Card className="border shadow-sm rounded-3 mb-4">
          <Card.Body className="p-3 p-md-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
              <h5 className="fw-bold text-dark mb-1">
                User Accounts &amp; Role Permissions
              </h5>
              <p className="text-muted small mb-0">
                Create authorized operator/manager accounts with default passwords, assign roles, toggle account status, and approve password resets.
              </p>
            </div>
            <div className="d-flex align-items-center gap-2">
              <Button variant="outline-secondary" size="sm" className="fw-semibold" onClick={loadAll} disabled={loading}>
                <i className="bi bi-arrow-clockwise me-1"></i> Refresh
              </Button>
              <Button variant="primary" size="sm" className="fw-bold px-3 py-2 shadow-sm" onClick={handleOpenCreate}>
                <i className="bi bi-person-plus-fill me-1.5"></i> Create User Account
              </Button>
            </div>
          </Card.Body>
        </Card>

        {/* Pending Password Reset Requests */}
        {resetRequests.length > 0 && (
          <Card className="border border-warning shadow-sm rounded-3 mb-4">
            <Card.Header className="bg-warning bg-opacity-10 border-bottom d-flex align-items-center justify-content-between">
              <span className="fw-bold text-dark small">
                <i className="bi bi-key-fill text-warning me-2"></i>
                Pending Password Reset Requests ({resetRequests.length})
              </span>
            </Card.Header>
            <Card.Body className="p-0">
              <Table responsive hover className="align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Requested Email</th>
                    <th>Requested At (SLST)</th>
                    <th className="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {resetRequests.map((req) => (
                    <tr key={req.id}>
                      <td className="fw-bold font-monospace">{req.email}</td>
                      <td className="small text-muted">{req.createdAtFormatted || req.createdAt || "—"}</td>
                      <td className="text-end">
                        <Button
                          variant="success"
                          size="sm"
                          className="fw-semibold me-2"
                          onClick={() => handleApproveRequest(req)}
                        >
                          Approve &amp; Reset Password
                        </Button>
                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={() => handleDismissRequest(req)}
                        >
                          Dismiss
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        )}

        {/* Registered Users Table */}
        <Card className="border shadow-sm rounded-3">
          <Card.Header className="bg-white border-bottom py-3 px-4 d-flex align-items-center justify-content-between">
            <span className="fw-bold text-dark">
              Registered Accounts ({users.length})
            </span>
            <Badge bg="secondary" pill>
              Web Admin Console Only
            </Badge>
          </Card.Header>
          <Card.Body className="p-0">
            {loading ? (
              <div className="text-center py-5">
                <Spinner animation="border" variant="primary" size="sm" className="me-2" />
                <span className="text-muted small">Loading user accounts...</span>
              </div>
            ) : users.length === 0 ? (
              <div className="text-center py-5 text-muted small">
                No user accounts found. Click <strong>Create User Account</strong> to add one.
              </div>
            ) : (
              <Table responsive hover className="align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>User</th>
                    <th>Assigned Role</th>
                    <th>Modules</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isSuper = (u.email || "").toLowerCase() === SUPER_ADMIN_EMAIL;
                    return (
                      <tr key={u.uid}>
                        <td>
                          <div className="fw-bold text-dark d-flex align-items-center gap-2">
                            <span>{u.displayName || "—"}</span>
                            {isSuper && (
                              <Badge bg="dark" style={{ fontSize: "0.65rem" }}>
                                SUPER ADMIN
                              </Badge>
                            )}
                          </div>
                          <div className="small text-muted font-monospace">{u.email}</div>
                        </td>
                        <td style={{ minWidth: 210 }}>
                          <Form.Select
                            size="sm"
                            value={u.role || "Machine Operator"}
                            disabled={isSuper}
                            onChange={(e) => handleInlineRoleChange(u, e.target.value)}
                            className="fw-semibold"
                          >
                            {AVAILABLE_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </Form.Select>
                        </td>
                        <td>
                          <div className="d-flex flex-wrap gap-1">
                            {(u.allowedModules || ["cutter"]).map((m) => (
                              <Badge key={m} bg={m === "cutter" ? "primary" : "success"} className="fw-semibold">
                                {m === "cutter" ? "Toyo Cutter" : "Rubber IoT"}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td>
                          <Form.Check
                            type="switch"
                            id={`status-${u.uid}`}
                            checked={u.status !== "inactive"}
                            disabled={isSuper}
                            label={
                              <span className={`small fw-bold ${u.status === "inactive" ? "text-danger" : "text-success"}`}>
                                {u.status === "inactive" ? "Inactive" : "Active"}
                              </span>
                            }
                            onChange={() => handleStatusToggle(u)}
                          />
                        </td>
                        <td className="text-end text-nowrap">
                          <Button
                            variant="outline-warning"
                            size="sm"
                            className="fw-semibold me-2 text-dark"
                            onClick={() => handleOpenResetModal(u)}
                            title="Reset Password"
                          >
                            <i className="bi bi-key me-1"></i> Reset Password
                          </Button>
                          {!isSuper && (
                            <Button
                              variant="outline-primary"
                              size="sm"
                              className="fw-semibold"
                              onClick={() => handleOpenEdit(u)}
                            >
                              <i className="bi bi-pencil me-1"></i> Edit
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            )}
          </Card.Body>
        </Card>
      </Container>

      {/* CREATE USER MODAL */}
      <Modal show={showCreateModal} onHide={() => setShowCreateModal(false)} centered backdrop="static">
        <Modal.Header closeButton className="bg-light">
          <Modal.Title className="fs-6 fw-bold">
            <i className="bi bi-person-plus-fill text-primary me-2"></i>
            Create New User Account
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleCreateSubmit}>
          <Modal.Body className="p-4 d-flex flex-column gap-3">
            {createError && (
              <Alert variant="danger" className="py-2 small mb-0">
                {createError}
              </Alert>
            )}
            <Form.Group>
              <Form.Label className="small fw-bold text-secondary text-uppercase">Full Name *</Form.Label>
              <Form.Control
                type="text"
                required
                placeholder="e.g. Nimal Perera"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
              />
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-bold text-secondary text-uppercase">Email Address *</Form.Label>
              <Form.Control
                type="email"
                required
                placeholder="e.g. operator1@toyocushion.lk"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-bold text-secondary text-uppercase">Default Password *</Form.Label>
              <InputGroup>
                <Form.Control
                  type={showNewPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="font-monospace fw-semibold"
                />
                <Button variant="outline-secondary" onClick={() => setShowNewPassword((v) => !v)}>
                  <i className={`bi ${showNewPassword ? "bi-eye-slash" : "bi-eye"}`}></i>
                </Button>
              </InputGroup>
              <Form.Text className="text-muted small">
                Minimum 6 characters. Share this default password securely with the user.
              </Form.Text>
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-bold text-secondary text-uppercase">Role *</Form.Label>
              <Form.Select value={newRole} onChange={(e) => setNewRole(e.target.value)} className="fw-semibold">
                {AVAILABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-bold text-secondary text-uppercase">Allowed Modules</Form.Label>
              <div className="d-flex flex-wrap gap-3">
                {AVAILABLE_MODULES.map((mod) => (
                  <Form.Check
                    key={mod.key}
                    type="checkbox"
                    id={`new-mod-${mod.key}`}
                    label={mod.label}
                    checked={newModules.includes(mod.key)}
                    onChange={() => toggleModule(newModules, setNewModules, mod.key)}
                  />
                ))}
              </div>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer className="bg-light">
            <Button variant="secondary" size="sm" onClick={() => setShowCreateModal(false)} disabled={isCreating}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" className="fw-bold px-3" disabled={isCreating}>
              {isCreating ? <Spinner size="sm" /> : "Create Account"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* EDIT USER MODAL */}
      <Modal show={!!editingUser} onHide={() => setEditingUser(null)} centered>
        <Modal.Header closeButton className="bg-light">
          <Modal.Title className="fs-6 fw-bold">
            Edit User Access: {editingUser?.email}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleEditSubmit}>
          <Modal.Body className="p-4 d-flex flex-column gap-3">
            <Form.Group>
              <Form.Label className="small fw-bold text-secondary text-uppercase">Display Name</Form.Label>
              <Form.Control
                type="text"
                required
                value={editDisplayName}
                onChange={(e) => setEditDisplayName(e.target.value)}
              />
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-bold text-secondary text-uppercase">Role</Form.Label>
              <Form.Select value={editRole} onChange={(e) => setEditRole(e.target.value)}>
                {AVAILABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-bold text-secondary text-uppercase">Allowed Modules</Form.Label>
              <div className="d-flex flex-wrap gap-3">
                {AVAILABLE_MODULES.map((mod) => (
                  <Form.Check
                    key={mod.key}
                    type="checkbox"
                    id={`edit-mod-${mod.key}`}
                    label={mod.label}
                    checked={editModules.includes(mod.key)}
                    onChange={() => toggleModule(editModules, setEditModules, mod.key)}
                  />
                ))}
              </div>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer className="bg-light">
            <Button variant="secondary" size="sm" onClick={() => setEditingUser(null)} disabled={isUpdating}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" className="fw-bold px-3" disabled={isUpdating}>
              {isUpdating ? <Spinner size="sm" /> : "Save Changes"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* RESET PASSWORD MODAL */}
      <Modal show={!!resetTarget} onHide={() => setResetTarget(null)} centered>
        <Modal.Header closeButton className="bg-warning bg-opacity-10">
          <Modal.Title className="fs-6 fw-bold text-dark">
            <i className="bi bi-key-fill text-warning me-2"></i>
            Reset Password for {resetTarget?.email}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleConfirmTempPasswordReset}>
          <Modal.Body className="p-4 d-flex flex-column gap-3">
            <Form.Group>
              <Form.Label className="small fw-bold text-secondary text-uppercase">
                Set New Default / Temporary Password
              </Form.Label>
              <Form.Control
                type="text"
                required
                minLength={6}
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                className="font-monospace fw-bold"
              />
              <Form.Text className="text-muted small">
                Directly updates the user's Firebase Auth password immediately.
              </Form.Text>
            </Form.Group>

            <div className="border-top pt-3 d-flex align-items-center justify-content-between">
              <span className="small text-muted">Or send Firebase reset email link:</span>
              <Button
                type="button"
                variant="outline-primary"
                size="sm"
                disabled={isResetting}
                onClick={() => handleSendEmailResetLink(resetTarget?.email)}
              >
                <i className="bi bi-envelope me-1"></i> Send Reset Email
              </Button>
            </div>
          </Modal.Body>
          <Modal.Footer className="bg-light">
            <Button variant="secondary" size="sm" onClick={() => setResetTarget(null)} disabled={isResetting}>
              Cancel
            </Button>
            <Button type="submit" variant="warning" size="sm" className="fw-bold px-3 text-dark" disabled={isResetting}>
              {isResetting ? <Spinner size="sm" /> : "Set Temporary Password"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
