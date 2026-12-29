package com.bus.modules.parent.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bus.modules.parent.entity.ParentNotificationEntity;

public interface ParentNotificationRepository extends JpaRepository<ParentNotificationEntity, Long> {
    List<ParentNotificationEntity> findByRecipientUserIdOrderByCreatedAtDesc(UUID recipientUserId);

    Optional<ParentNotificationEntity> findByIdAndRecipientUserId(Long id, UUID recipientUserId);

    long countByRecipientUserIdAndReadFalse(UUID recipientUserId);
}
